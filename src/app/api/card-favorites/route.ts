import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_TARGET_TYPES = new Set(["ARTIST", "SPECIAL_EVENT"]);

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, items: [] });
    }

    const rows = await prisma.cardFavorite.findMany({
      where: { userId: user.id },
      select: { targetType: true, targetId: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      authenticated: true,
      items: rows,
    });
  } catch (error) {
    console.error("GET /api/card-favorites failed:", error);
    return NextResponse.json(
      { authenticated: false, items: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      targetType?: unknown;
      targetId?: unknown;
    };

    const targetType =
      typeof body.targetType === "string" ? body.targetType.trim() : "";
    const targetId =
      typeof body.targetId === "string" ? body.targetId.trim() : "";

    if (!VALID_TARGET_TYPES.has(targetType) || !targetId) {
      return NextResponse.json(
        { error: "ข้อมูลรายการโปรดไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const existing = await prisma.cardFavorite.findUnique({
      where: {
        userId_targetType_targetId: {
          userId: user.id,
          targetType,
          targetId,
        },
      },
    });

    if (existing) {
      await prisma.cardFavorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ favorited: false, targetType, targetId });
    }

    await prisma.cardFavorite.create({
      data: {
        userId: user.id,
        targetType,
        targetId,
      },
    });

    return NextResponse.json({ favorited: true, targetType, targetId });
  } catch (error) {
    console.error("POST /api/card-favorites failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกรายการโปรดได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
