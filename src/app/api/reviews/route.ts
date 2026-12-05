import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ARTIST_VIBE_TAGS,
  safeParseJsonStringArray,
  VENUE_VIBE_TAGS,
  type ReviewDTO,
  type ReviewsApiResponse,
} from "@/lib/reviews";

const VALID_ARTIST_VIBES = new Set<string>(ARTIST_VIBE_TAGS);
const VALID_VENUE_VIBES = new Set<string>(VENUE_VIBE_TAGS);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const limit = Math.min(
      30,
      Math.max(1, Number(searchParams.get("limit") ?? "12") || 12)
    );
    const artistId = (searchParams.get("artistId") ?? "").trim();
    const venue = (searchParams.get("venue") ?? "").trim().toLowerCase();
    const venueId = (searchParams.get("venueId") ?? "").trim();
    const organizer = (searchParams.get("organizer") ?? "").trim().toLowerCase();
    const specialEventId = (searchParams.get("specialEventId") ?? "").trim();
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const [allRows, allArtists] = await Promise.all([
      prisma.eventReview.findMany({
        include: {
          user: {
            select: {
              username: true,
              displayName: true,
              avatarColor: true,
            },
          },
          event: {
            include: { artist: true, venue: true },
          },
          specialEvent: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.artist.findMany({
        select: { id: true, name: true },
      }),
    ]);

    const artistById = new Map(allArtists.map((a) => [a.id, a]));

    // Map all rows to DTOs & compute global 3-axis facets
    const artistFacetMap = new Map<string, { id: string; name: string; count: number }>();
    const venueFacetMap = new Map<string, { name: string; venueId: string | null; count: number }>();
    const orgFacetMap = new Map<string, { name: string; count: number }>();

    const allDtos: ReviewDTO[] = allRows.map((row) => {
      const taggedIds = safeParseJsonStringArray(row.taggedArtistIds);
      const taggedArtists = taggedIds
        .map((id) => artistById.get(id))
        .filter((a): a is { id: string; name: string } => Boolean(a));

      if (taggedArtists.length === 0 && row.event?.artist) {
        taggedArtists.push({
          id: row.event.artist.id,
          name: row.event.artist.name,
        });
      }

      for (const a of taggedArtists) {
        const prev = artistFacetMap.get(a.id);
        if (prev) prev.count += 1;
        else artistFacetMap.set(a.id, { id: a.id, name: a.name, count: 1 });
      }

      const venueKey = row.venueName.trim().toLowerCase();
      if (venueKey) {
        const prev = venueFacetMap.get(venueKey);
        if (prev) prev.count += 1;
        else
          venueFacetMap.set(venueKey, {
            name: row.venueName,
            venueId: row.venueId,
            count: 1,
          });
      }

      if (row.organizerTag) {
        const orgKey = row.organizerTag.trim().toLowerCase();
        const prev = orgFacetMap.get(orgKey);
        if (prev) prev.count += 1;
        else orgFacetMap.set(orgKey, { name: row.organizerTag, count: 1 });
      }

      const eventTitle =
        row.targetType === "SPECIAL_EVENT" && row.specialEvent
          ? row.specialEvent.title
          : row.event
            ? `${row.event.artist.name} @ ${row.event.venue.name}`
            : row.venueName;

      const eventDate =
        row.targetType === "SPECIAL_EVENT" && row.specialEvent
          ? row.specialEvent.startDate.toISOString()
          : row.event
            ? row.event.eventDate.toISOString()
            : null;

      return {
        id: row.id,
        targetType:
          row.targetType === "SPECIAL_EVENT" ? "SPECIAL_EVENT" : "EVENT",
        eventId: row.eventId,
        specialEventId: row.specialEventId,
        eventTitle,
        eventDate,
        taggedArtists,
        venueName: row.venueName,
        venueId: row.venueId,
        organizerTag: row.organizerTag,
        rating: row.rating,
        artistVibeTags: safeParseJsonStringArray(row.artistVibeTags),
        venueVibeTags: safeParseJsonStringArray(row.venueVibeTags),
        comment: row.comment,
        createdAt: row.createdAt.toISOString(),
        author: row.user,
      };
    });

    // Apply 3-axis & keyword filters
    const filtered = allDtos.filter((dto) => {
      if (artistId && !dto.taggedArtists.some((a) => a.id === artistId)) {
        return false;
      }
      if (venueId && dto.venueId !== venueId) {
        return false;
      }
      if (venue && !dto.venueName.toLowerCase().includes(venue)) {
        return false;
      }
      if (specialEventId && dto.specialEventId !== specialEventId) {
        return false;
      }
      if (
        organizer &&
        !(dto.organizerTag ?? "").toLowerCase().includes(organizer)
      ) {
        return false;
      }
      if (q) {
        const hay = [
          dto.eventTitle,
          dto.venueName,
          dto.organizerTag ?? "",
          dto.comment,
          ...dto.taggedArtists.map((a) => a.name),
          ...dto.artistVibeTags,
          ...dto.venueVibeTags,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Aggregate Vibe Tag counts for the active filter
    const artistVibeCounts: Record<string, number> = {};
    const venueVibeCounts: Record<string, number> = {};
    for (const dto of filtered) {
      for (const tag of dto.artistVibeTags) {
        artistVibeCounts[tag] = (artistVibeCounts[tag] ?? 0) + 1;
      }
      for (const tag of dto.venueVibeTags) {
        venueVibeCounts[tag] = (venueVibeCounts[tag] ?? 0) + 1;
      }
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const reviews = filtered.slice(offset, offset + limit);

    const payload: ReviewsApiResponse = {
      reviews,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
      vibeCounts: {
        artist: artistVibeCounts,
        venue: venueVibeCounts,
      },
      facets: {
        artists: Array.from(artistFacetMap.values()).sort(
          (a, b) => b.count - a.count
        ),
        venues: Array.from(venueFacetMap.values()).sort(
          (a, b) => b.count - a.count
        ),
        organizers: Array.from(orgFacetMap.values()).sort(
          (a, b) => b.count - a.count
        ),
      },
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("GET /api/reviews failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรีวิวได้ในขณะนี้" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนเขียนรีวิว" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      targetType?: unknown;
      eventId?: unknown;
      specialEventId?: unknown;
      taggedArtistIds?: unknown;
      rating?: unknown;
      artistVibeTags?: unknown;
      venueVibeTags?: unknown;
      comment?: unknown;
    };

    const targetType =
      body.targetType === "SPECIAL_EVENT" ? "SPECIAL_EVENT" : "EVENT";
    const rating = Number(body.rating);
    const comment =
      typeof body.comment === "string" ? body.comment.trim() : "";

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "กรุณาให้คะแนน 1 ถึง 5 ดาว" },
        { status: 400 }
      );
    }

    if (comment.length < 2 || comment.length > 800) {
      return NextResponse.json(
        { error: "กรุณาเขียนรีวิวอย่างน้อย 2 ตัวอักษร (สูงสุด 800 ตัวอักษร)" },
        { status: 400 }
      );
    }

    const artistVibeTags = Array.isArray(body.artistVibeTags)
      ? Array.from(
          new Set(
            body.artistVibeTags.filter(
              (t): t is string =>
                typeof t === "string" && VALID_ARTIST_VIBES.has(t)
            )
          )
        )
      : [];

    const venueVibeTags = Array.isArray(body.venueVibeTags)
      ? Array.from(
          new Set(
            body.venueVibeTags.filter(
              (t): t is string =>
                typeof t === "string" && VALID_VENUE_VIBES.has(t)
            )
          )
        )
      : [];

    let eventId: string | null = null;
    let specialEventId: string | null = null;
    let venueName = "";
    let venueId: string | null = null;
    let organizerTag: string | null = null;
    let taggedArtistIds: string[] = [];

    if (targetType === "EVENT") {
      const id = typeof body.eventId === "string" ? body.eventId.trim() : "";
      const ev = await prisma.event.findUnique({
        where: { id },
        include: { artist: true, venue: true },
      });
      if (!ev) {
        return NextResponse.json(
          { error: "ไม่พบงานคอนเสิร์ตที่ต้องการรีวิว" },
          { status: 404 }
        );
      }
      eventId = ev.id;
      venueName = ev.venue.name;
      venueId = ev.venue.id;
      organizerTag = ev.organizer || null;
      taggedArtistIds = [ev.artist.id];
    } else {
      const id =
        typeof body.specialEventId === "string"
          ? body.specialEventId.trim()
          : "";
      const se = await prisma.specialEvent.findUnique({ where: { id } });
      if (!se) {
        return NextResponse.json(
          { error: "ไม่พบงาน Event ที่ต้องการรีวิว" },
          { status: 404 }
        );
      }
      specialEventId = se.id;
      venueName = se.venueName;
      venueId = null;
      organizerTag = se.organizer || se.title;

      const requestedIds = Array.isArray(body.taggedArtistIds)
        ? body.taggedArtistIds.filter(
            (x): x is string => typeof x === "string" && x.trim().length > 0
          )
        : [];
      if (requestedIds.length > 0) {
        const existingArtists = await prisma.artist.findMany({
          where: { id: { in: requestedIds } },
          select: { id: true },
        });
        taggedArtistIds = existingArtists.map((a) => a.id);
      }
    }

    const created = await prisma.eventReview.create({
      data: {
        userId: user.id,
        targetType,
        eventId,
        specialEventId,
        taggedArtistIds: JSON.stringify(taggedArtistIds),
        venueName,
        venueId,
        organizerTag,
        rating,
        artistVibeTags: JSON.stringify(artistVibeTags),
        venueVibeTags: JSON.stringify(venueVibeTags),
        comment,
      },
    });

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reviews failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกรีวิวได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
