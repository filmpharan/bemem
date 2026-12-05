import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import {
  parseEventScope,
  parseTimeframe,
  queryFilteredEvents,
} from "@/lib/events-query";
import { prisma } from "@/lib/prisma";
import { normalizeThaiProvinceName } from "@/lib/thai-provinces";
import { normalizeVenueName } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  try {
    const province = searchParams.get("province") ?? undefined;
    const district = searchParams.get("district") ?? undefined;
    const q = searchParams.get("q") ?? undefined;
    const timeframe = parseTimeframe(searchParams.get("timeframe"));
    const scope = parseEventScope(searchParams.get("scope"), "upcoming");

    const data = await queryFilteredEvents({
      province,
      district,
      q,
      timeframe,
      scope,
    });

    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/events failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถดึงข้อมูลคอนเสิร์ตได้ในขณะนี้" },
      { status: 500 }
    );
  }
}

interface IncomingEventPayload {
  date?: unknown;
  timeText?: unknown;
  venueName?: unknown;
  district?: unknown;
  province?: unknown;
  notes?: unknown;
}

interface BatchSavePayload {
  artistName?: unknown;
  posterUrl?: unknown;
  events?: unknown;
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

export async function POST(request: NextRequest) {
  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "กรุณาปลดล็อกสิทธิ์แอดมินก่อนใช้งาน" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as BatchSavePayload;

    const artistName =
      typeof body.artistName === "string" ? body.artistName.trim() : "";
    const posterUrl =
      typeof body.posterUrl === "string" && body.posterUrl.trim()
        ? body.posterUrl.trim()
        : null;

    if (!artistName) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อศิลปินก่อนบันทึกข้อมูล" },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.events) || body.events.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเพิ่มรายการคอนเสิร์ตอย่างน้อย 1 งาน" },
        { status: 400 }
      );
    }

    const validatedEvents: Array<{
      eventDate: Date;
      timeText: string | null;
      venueName: string;
      normalizedVenueName: string;
      district: string;
      province: string;
      notes: string | null;
    }> = [];

    for (let i = 0; i < body.events.length; i++) {
      const row = body.events[i] as IncomingEventPayload;
      const rowNum = i + 1;

      const dateStr = typeof row.date === "string" ? row.date.trim() : "";
      const timeText =
        typeof row.timeText === "string" ? row.timeText.trim() : "";
      const venueName =
        typeof row.venueName === "string" ? row.venueName.trim() : "";
      const district =
        typeof row.district === "string" ? row.district.trim() : "";
      const rawProvince =
        typeof row.province === "string" ? row.province.trim() : "";
      const notes = typeof row.notes === "string" ? row.notes.trim() : "";

      const eventDate = parseEventDateTime(dateStr, timeText);
      if (!eventDate) {
        return NextResponse.json(
          { error: `แถวที่ ${rowNum}: กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)` },
          { status: 400 }
        );
      }

      if (!venueName) {
        return NextResponse.json(
          { error: `แถวที่ ${rowNum}: กรุณาระบุชื่อร้านหรือสถานที่จัดงาน` },
          { status: 400 }
        );
      }

      const province = normalizeThaiProvinceName(rawProvince);
      if (!province) {
        return NextResponse.json(
          {
            error: `แถวที่ ${rowNum}: กรุณาเลือกจังหวัดที่ถูกต้องจาก 77 จังหวัด`,
          },
          { status: 400 }
        );
      }

      const normalizedVenue = normalizeVenueName(venueName);
      if (!normalizedVenue) {
        return NextResponse.json(
          { error: `แถวที่ ${rowNum}: ชื่อสถานที่ไม่ถูกต้อง` },
          { status: 400 }
        );
      }

      validatedEvents.push({
        eventDate,
        timeText: timeText || null,
        venueName,
        normalizedVenueName: normalizedVenue,
        district,
        province,
        notes: notes || null,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const artist = await tx.artist.upsert({
        where: { name: artistName },
        update: {},
        create: { name: artistName },
      });

      let createdCount = 0;

      for (const item of validatedEvents) {
        const existingVenue = await tx.venue.findUnique({
          where: {
            normalizedName_province: {
              normalizedName: item.normalizedVenueName,
              province: item.province,
            },
          },
        });

        let venueId: string;

        if (existingVenue) {
          if (!existingVenue.district && item.district) {
            await tx.venue.update({
              where: { id: existingVenue.id },
              data: { district: item.district },
            });
          }
          venueId = existingVenue.id;
        } else {
          const createdVenue = await tx.venue.create({
            data: {
              name: item.venueName,
              normalizedName: item.normalizedVenueName,
              district: item.district,
              province: item.province,
            },
          });
          venueId = createdVenue.id;
        }

        await tx.event.create({
          data: {
            artistId: artist.id,
            venueId,
            eventDate: item.eventDate,
            timeText: item.timeText,
            posterUrl,
            notes: item.notes,
          },
        });

        createdCount += 1;
      }

      return {
        createdCount,
        artistName: artist.name,
      };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("POST /api/events failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกตารางคอนเสิร์ตได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
