import { NextRequest, NextResponse } from "next/server";
import { getBangkokStartOfTodayDate, parseEventScope } from "@/lib/events-query";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const scope = parseEventScope(
      request.nextUrl.searchParams.get("scope"),
      "upcoming"
    );
    const startOfToday = getBangkokStartOfTodayDate();
    const eventCountFilter =
      scope === "upcoming"
        ? { where: { eventDate: { gte: startOfToday } } }
        : scope === "past"
          ? { where: { eventDate: { lt: startOfToday } } }
          : undefined;

    const artists = await prisma.artist.findMany({
      select: {
        id: true,
        name: true,
        coverImageUrl: true,
        _count: {
          select: {
            events: eventCountFilter ?? true,
          },
        },
      },
      orderBy: [{ name: "asc" }],
    });

    artists.sort((a, b) => {
      if (b._count.events !== a._count.events) {
        return b._count.events - a._count.events;
      }
      return a.name.localeCompare(b.name, "th");
    });

    return NextResponse.json({ artists });
  } catch (error) {
    console.error("GET /api/artists failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายชื่อศิลปินได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
