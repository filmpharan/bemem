import { NextRequest, NextResponse } from "next/server";
import { getBangkokStartOfTodayDate } from "@/lib/events-query";
import { prisma } from "@/lib/prisma";
import type { PastEventOptionDTO } from "@/lib/reviews";
import { parseLineupList } from "@/lib/special-events-query";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number(searchParams.get("limit") ?? "20") || 20)
    );
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const startOfToday = getBangkokStartOfTodayDate();

    const [pastEvents, pastSpecialEvents, allArtists] = await Promise.all([
      prisma.event.findMany({
        where: { eventDate: { lt: startOfToday } },
        include: { artist: true, venue: true },
        orderBy: { eventDate: "desc" },
      }),
      prisma.specialEvent.findMany({
        where: { endDate: { lt: startOfToday } },
        orderBy: { endDate: "desc" },
      }),
      prisma.artist.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const artistByLowerName = new Map(
      allArtists.map((a) => [a.name.toLowerCase(), a])
    );

    const combined: PastEventOptionDTO[] = [];

    for (const ev of pastEvents) {
      combined.push({
        targetType: "EVENT",
        id: ev.id,
        title: `${ev.artist.name} @ ${ev.venue.name}`,
        dateIso: ev.eventDate.toISOString(),
        venueName: ev.venue.name,
        venueId: ev.venue.id,
        province: ev.venue.province,
        organizer: ev.organizer,
        artistId: ev.artist.id,
        artistName: ev.artist.name,
        lineupArtists: [{ id: ev.artist.id, name: ev.artist.name }],
      });
    }

    for (const se of pastSpecialEvents) {
      const lineupNames = parseLineupList(se.lineup);
      const matchedArtists: Array<{ id: string; name: string }> = [];
      for (const name of lineupNames) {
        const match = artistByLowerName.get(name.toLowerCase());
        if (match) matchedArtists.push(match);
      }

      combined.push({
        targetType: "SPECIAL_EVENT",
        id: se.id,
        title: se.title,
        dateIso: se.endDate.toISOString(),
        venueName: se.venueName,
        venueId: null,
        province: se.province,
        organizer: se.organizer || se.title,
        artistId: null,
        artistName: null,
        lineupArtists: matchedArtists.length > 0 ? matchedArtists : allArtists.slice(0, 12),
      });
    }

    combined.sort(
      (a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime()
    );

    const filtered = q
      ? combined.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.venueName.toLowerCase().includes(q) ||
            item.province.toLowerCase().includes(q) ||
            (item.artistName ?? "").toLowerCase().includes(q) ||
            (item.organizer ?? "").toLowerCase().includes(q)
        )
      : combined;

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const items = filtered.slice(offset, offset + limit);

    return NextResponse.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    });
  } catch (error) {
    console.error("GET /api/reviews/past-events failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายการงานที่จบไปแล้วได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
