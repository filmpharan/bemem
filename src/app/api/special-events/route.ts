import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import { parseEventScope } from "@/lib/events-query";
import { prisma } from "@/lib/prisma";
import {
  flattenDailyLineup,
  mapSpecialEventToDTO,
  querySpecialEvents,
  sanitizeDailyLineupInput,
} from "@/lib/special-events-query";

function parseCoord(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Number(num.toFixed(6));
}

export async function GET(request: NextRequest) {
  try {
    const scope = parseEventScope(
      request.nextUrl.searchParams.get("scope"),
      "upcoming"
    );
    const events = await querySpecialEvents(scope);
    return NextResponse.json({ events });
  } catch (error) {
    console.error("GET /api/special-events failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายการ Event ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์แอดมิน กรุณาปลดล็อกหน้าแอดมินก่อน" },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      title?: unknown;
      startDate?: unknown;
      endDate?: unknown;
      venueName?: unknown;
      district?: unknown;
      province?: unknown;
      lat?: unknown;
      lng?: unknown;
      lineup?: unknown;
      dailyLineup?: unknown;
      description?: unknown;
      organizer?: unknown;
    };

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const venueName =
      typeof body.venueName === "string" ? body.venueName.trim() : "";
    const district =
      typeof body.district === "string" ? body.district.trim() : "";
    const province =
      typeof body.province === "string" ? body.province.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    const organizer =
      typeof body.organizer === "string" ? body.organizer.trim() : "";

    const dailyLineup = sanitizeDailyLineupInput(body.dailyLineup);
    const rawLineup = typeof body.lineup === "string" ? body.lineup.trim() : "";
    const lineup = rawLineup || flattenDailyLineup(dailyLineup);

    const lat = parseCoord(body.lat, 5.0, 21.0);
    const lng = parseCoord(body.lng, 97.0, 106.0);

    const startDate =
      typeof body.startDate === "string" ? new Date(body.startDate) : null;
    const endDate =
      typeof body.endDate === "string" ? new Date(body.endDate) : null;

    if (!title || !venueName || !province) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่องาน สถานที่ และจังหวัดให้ครบถ้วน" },
        { status: 400 }
      );
    }

    if (
      !startDate ||
      !endDate ||
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime())
    ) {
      return NextResponse.json(
        { error: "กรุณาระบุวันเริ่มและวันสิ้นสุดให้ถูกต้อง" },
        { status: 400 }
      );
    }

    if (endDate.getTime() < startDate.getTime()) {
      return NextResponse.json(
        { error: "วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น" },
        { status: 400 }
      );
    }

    const created = await prisma.specialEvent.create({
      data: {
        title: title.slice(0, 120),
        startDate,
        endDate,
        venueName: venueName.slice(0, 120),
        district: district.slice(0, 80),
        province: province.slice(0, 60),
        lat,
        lng,
        lineup: lineup.slice(0, 1500),
        dailyLineup: JSON.stringify(dailyLineup),
        description: description.slice(0, 1000),
        organizer: organizer ? organizer.slice(0, 120) : null,
      },
    });

    return NextResponse.json(
      { event: mapSpecialEventToDTO(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/special-events failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้าง Event ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
