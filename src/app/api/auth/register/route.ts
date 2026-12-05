import { NextRequest, NextResponse } from "next/server";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      username?: unknown;
      displayName?: unknown;
      password?: unknown;
      avatarColor?: unknown;
    };

    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    const displayName =
      typeof body.displayName === "string" ? body.displayName.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const rawColor =
      typeof body.avatarColor === "string" ? body.avatarColor.trim() : "";
    const avatarColor = HEX_COLOR_REGEX.test(rawColor) ? rawColor : "#A3E635";

    if (!USERNAME_REGEX.test(username)) {
      return NextResponse.json(
        {
          error:
            "ชื่อผู้ใช้ต้องยาว 3–20 ตัวอักษร และใช้ได้เฉพาะ a-z, 0-9 หรือ _ เท่านั้น",
        },
        { status: 400 }
      );
    }

    if (displayName.length < 1 || displayName.length > 40) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อที่แสดง (1–40 ตัวอักษร)" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น" },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);

    const created = await prisma.user.create({
      data: {
        username,
        displayName,
        passwordHash,
        avatarColor,
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        bio: true,
        avatarColor: true,
        createdAt: true,
      },
    });

    await setSessionCookie(created.id);

    return NextResponse.json(
      {
        user: {
          ...created,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/auth/register failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสมัครสมาชิกได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
