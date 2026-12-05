import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบเพื่อบันทึกงานที่อยากไป" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as { eventId?: unknown };
    const eventId =
      typeof body.eventId === "string" ? body.eventId.trim() : "";

    if (!eventId) {
      return NextResponse.json(
        { error: "กรุณาระบุรหัสงานคอนเสิร์ต" },
        { status: 400 }
      );
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true },
    });

    if (!event) {
      return NextResponse.json(
        { error: "ไม่พบงานคอนเสิร์ตนี้ในระบบ" },
        { status: 404 }
      );
    }

    const existing = await prisma.favorite.findUnique({
      where: {
        userId_eventId: {
          userId: user.id,
          eventId,
        },
      },
      select: { id: true },
    });

    let favorited: boolean;
    if (existing) {
      await prisma.favorite.delete({
        where: { id: existing.id },
      });
      favorited = false;
    } else {
      await prisma.favorite.create({
        data: {
          userId: user.id,
          eventId,
        },
      });
      favorited = true;
    }

    const favoriteCount = await prisma.favorite.count({
      where: { userId: user.id },
    });

    return NextResponse.json({
      favorited,
      eventId,
      favoriteCount,
    });
  } catch (error) {
    console.error("POST /api/favorites/toggle failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตรายการโปรดได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
