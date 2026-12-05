import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import { deleteBlobUrl, isVercelBlobUrl } from "@/lib/blob-storage";
import { prisma } from "@/lib/prisma";
import {
  flattenDailyLineup,
  mapSpecialEventToDTO,
  sanitizeDailyLineupInput,
} from "@/lib/special-events-query";

function parseCoord(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Number(num.toFixed(6));
}

async function removeCoverFile(url: string | null | undefined) {
  if (!url || !isVercelBlobUrl(url)) return;
  const [artistRefs, eventRefs] = await Promise.all([
    prisma.artist.count({ where: { coverImageUrl: url } }),
    prisma.specialEvent.count({ where: { coverImageUrl: url } }),
  ]);
  if (artistRefs > 0 || eventRefs > 0) return;

  await deleteBlobUrl(url);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์แอดมิน กรุณาปลดล็อกหน้าแอดมินก่อน" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.specialEvent.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูล Event ที่ต้องการแก้ไข" },
        { status: 404 }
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

    const title =
      typeof body.title === "string" ? body.title.trim() : existing.title;
    const venueName =
      typeof body.venueName === "string"
        ? body.venueName.trim()
        : existing.venueName;
    const district =
      typeof body.district === "string"
        ? body.district.trim()
        : existing.district;
    const province =
      typeof body.province === "string"
        ? body.province.trim()
        : existing.province;
    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : existing.description;
    const organizer =
      typeof body.organizer === "string"
        ? body.organizer.trim()
        : existing.organizer ?? "";

    const hasDailyUpdate = body.dailyLineup !== undefined;
    const dailyLineup = hasDailyUpdate
      ? sanitizeDailyLineupInput(body.dailyLineup)
      : undefined;

    const rawLineup =
      typeof body.lineup === "string" ? body.lineup.trim() : existing.lineup;
    const lineup =
      dailyLineup && dailyLineup.length > 0 && !rawLineup
        ? flattenDailyLineup(dailyLineup)
        : rawLineup;

    const lat =
      body.lat !== undefined ? parseCoord(body.lat, 5.0, 21.0) : existing.lat;
    const lng =
      body.lng !== undefined ? parseCoord(body.lng, 97.0, 106.0) : existing.lng;

    const startDate =
      typeof body.startDate === "string"
        ? new Date(body.startDate)
        : existing.startDate;
    const endDate =
      typeof body.endDate === "string"
        ? new Date(body.endDate)
        : existing.endDate;

    if (!title || !venueName || !province) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่องาน สถานที่ และจังหวัดให้ครบถ้วน" },
        { status: 400 }
      );
    }

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate.getTime() < startDate.getTime()
    ) {
      return NextResponse.json(
        { error: "ช่วงวันที่ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const updated = await prisma.specialEvent.update({
      where: { id },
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
        ...(dailyLineup !== undefined
          ? { dailyLineup: JSON.stringify(dailyLineup) }
          : {}),
        description: description.slice(0, 1000),
        organizer: organizer ? organizer.slice(0, 120) : null,
      },
    });

    return NextResponse.json({ event: mapSpecialEventToDTO(updated) });
  } catch (error) {
    console.error("PATCH /api/special-events/[id] failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการแก้ไข Event ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์แอดมิน กรุณาปลดล็อกหน้าแอดมินก่อน" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.specialEvent.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูล Event ที่ต้องการลบ" },
        { status: 404 }
      );
    }

    await prisma.specialEvent.delete({ where: { id } });
    await removeCoverFile(existing.coverImageUrl);

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/special-events/[id] failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถลบ Event ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
