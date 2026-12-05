import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeThaiProvinceName } from "@/lib/thai-provinces";
import { normalizeVenueName } from "@/lib/utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /(\d{1,2})[:.](\d{2})/;

function parseEventDateTime(dateStr: string, timeText: string): Date | null {
  if (!DATE_REGEX.test(dateStr)) return null;

  let hours = "19";
  let minutes = "00";

  const timeMatch = timeText.match(TIME_REGEX);
  if (timeMatch) {
    const h = Number(timeMatch[1]);
    const m = Number(timeMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      hours = String(h).padStart(2, "0");
      minutes = String(m).padStart(2, "0");
    }
  }

  const parsed = new Date(`${dateStr}T${hours}:${minutes}:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "กรุณาปลดล็อกสิทธิ์แอดมินก่อนใช้งาน" },
        { status: 401 }
      );
    }

    const existing = await prisma.event.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบงานคอนเสิร์ตที่ต้องการลบ" },
        { status: 404 }
      );
    }

    await prisma.event.delete({ where: { id } });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error(`DELETE /api/events/${id} failed:`, error);
    return NextResponse.json(
      { error: "ไม่สามารถลบงานคอนเสิร์ตได้ในขณะนี้" },
      { status: 500 }
    );
  }
}

interface PatchEventPayload {
  artistName?: unknown;
  date?: unknown;
  eventDate?: unknown;
  timeText?: unknown;
  notes?: unknown;
  organizer?: unknown;
  venueName?: unknown;
  district?: unknown;
  province?: unknown;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "กรุณาปลดล็อกสิทธิ์แอดมินก่อนใช้งาน" },
        { status: 401 }
      );
    }

    const existing = await prisma.event.findUnique({
      where: { id },
      include: {
        artist: true,
        venue: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบงานคอนเสิร์ตที่ต้องการแก้ไข" },
        { status: 404 }
      );
    }

    const body = (await request.json()) as PatchEventPayload;

    const nextTimeText =
      typeof body.timeText === "string"
        ? body.timeText.trim()
        : existing.timeText ?? "";

    const nextNotes =
      typeof body.notes === "string" ? body.notes.trim() : existing.notes ?? "";
    const nextOrganizer =
      typeof body.organizer === "string"
        ? body.organizer.trim()
        : existing.organizer ?? "";

    let nextEventDate = existing.eventDate;
    if (typeof body.date === "string" && body.date.trim()) {
      const parsed = parseEventDateTime(body.date.trim(), nextTimeText);
      if (!parsed) {
        return NextResponse.json(
          { error: "รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)" },
          { status: 400 }
        );
      }
      nextEventDate = parsed;
    } else if (typeof body.eventDate === "string" && body.eventDate.trim()) {
      const parsed = new Date(body.eventDate.trim());
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "รูปแบบวันที่ไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      nextEventDate = parsed;
    }

    const incomingVenueName =
      typeof body.venueName === "string"
        ? body.venueName.trim()
        : existing.venue.name;
    const incomingDistrict =
      typeof body.district === "string"
        ? body.district.trim()
        : existing.venue.district;
    const incomingRawProvince =
      typeof body.province === "string"
        ? body.province.trim()
        : existing.venue.province;

    if (!incomingVenueName) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อร้านหรือสถานที่จัดงาน" },
        { status: 400 }
      );
    }

    const normalizedProvince = normalizeThaiProvinceName(incomingRawProvince);
    if (!normalizedProvince) {
      return NextResponse.json(
        { error: "กรุณาเลือกจังหวัดที่ถูกต้องจาก 77 จังหวัด" },
        { status: 400 }
      );
    }

    const normalizedVenue = normalizeVenueName(incomingVenueName);
    if (!normalizedVenue) {
      return NextResponse.json(
        { error: "ชื่อสถานที่ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const incomingArtistName =
      typeof body.artistName === "string" && body.artistName.trim()
        ? body.artistName.trim()
        : existing.artist.name;

    const updated = await prisma.$transaction(async (tx) => {
      let artistId = existing.artistId;
      if (incomingArtistName !== existing.artist.name) {
        const artist = await tx.artist.upsert({
          where: { name: incomingArtistName },
          update: {},
          create: { name: incomingArtistName },
        });
        artistId = artist.id;
      }

      const matchedVenue = await tx.venue.findUnique({
        where: {
          normalizedName_province: {
            normalizedName: normalizedVenue,
            province: normalizedProvince,
          },
        },
      });

      let venueId: string;
      if (matchedVenue) {
        await tx.venue.update({
          where: { id: matchedVenue.id },
          data: {
            name: incomingVenueName,
            district: incomingDistrict,
          },
        });
        venueId = matchedVenue.id;
      } else {
        const createdVenue = await tx.venue.create({
          data: {
            name: incomingVenueName,
            normalizedName: normalizedVenue,
            district: incomingDistrict,
            province: normalizedProvince,
          },
        });
        venueId = createdVenue.id;
      }

      return tx.event.update({
        where: { id },
        data: {
          artistId,
          venueId,
          eventDate: nextEventDate,
          timeText: nextTimeText || null,
          notes: nextNotes || null,
          organizer: nextOrganizer ? nextOrganizer.slice(0, 120) : null,
        },
        include: {
          artist: true,
          venue: true,
        },
      });
    });

    return NextResponse.json({
      event: {
        id: updated.id,
        eventDate: updated.eventDate.toISOString(),
        timeText: updated.timeText,
        posterUrl: updated.posterUrl,
        notes: updated.notes,
        organizer: updated.organizer,
        artist: {
          id: updated.artist.id,
          name: updated.artist.name,
          imageUrl: updated.artist.imageUrl,
          coverImageUrl: updated.artist.coverImageUrl,
        },
        venue: {
          id: updated.venue.id,
          name: updated.venue.name,
          district: updated.venue.district,
          province: updated.venue.province,
        },
      },
    });
  } catch (error) {
    console.error(`PATCH /api/events/${id} failed:`, error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตข้อมูลคอนเสิร์ตได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
