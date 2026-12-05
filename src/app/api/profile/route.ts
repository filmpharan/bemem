import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  normalizeAvatarConfig,
  parseAvatarConfig,
  parseCardTheme,
  parseStringArray,
} from "@/lib/fan-pass";
import { prisma } from "@/lib/prisma";

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function sanitizeStringList(input: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of input) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().slice(0, maxLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }

  return result;
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนแก้ไขโปรไฟล์" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      displayName?: unknown;
      bio?: unknown;
      avatarColor?: unknown;
      clubName?: unknown;
      favoriteArtists?: unknown;
      concertVibes?: unknown;
      anthemSong?: unknown;
      cardTheme?: unknown;
      avatarConfig?: unknown;
    };

    const displayName =
      typeof body.displayName === "string"
        ? body.displayName.trim()
        : currentUser.displayName;
    const bio =
      typeof body.bio === "string" ? body.bio.trim() : currentUser.bio;
    const rawColor =
      typeof body.avatarColor === "string"
        ? body.avatarColor.trim()
        : currentUser.avatarColor;
    const clubName =
      typeof body.clubName === "string" ? body.clubName.trim() : undefined;
    const anthemSong =
      typeof body.anthemSong === "string" ? body.anthemSong.trim() : undefined;

    if (displayName.length < 1 || displayName.length > 40) {
      return NextResponse.json(
        { error: "ชื่อที่แสดงต้องมีความยาว 1–40 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (bio.length > 160) {
      return NextResponse.json(
        { error: "คำแนะนำตัว (Bio) ต้องไม่เกิน 160 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (clubName !== undefined && clubName.length > 40) {
      return NextResponse.json(
        { error: "ชื่อคลับ / บ้านด้อม ต้องไม่เกิน 40 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (anthemSong !== undefined && anthemSong.length > 60) {
      return NextResponse.json(
        { error: "เพลงชาติประจำตัวต้องไม่เกิน 60 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (!HEX_COLOR_REGEX.test(rawColor)) {
      return NextResponse.json(
        { error: "รูปแบบสี Avatar ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const normalizedAvatar =
      body.avatarConfig !== undefined
        ? normalizeAvatarConfig(body.avatarConfig)
        : undefined;

    const favoriteArtists =
      body.favoriteArtists !== undefined
        ? sanitizeStringList(body.favoriteArtists, 3, 40)
        : undefined;

    const concertVibes =
      body.concertVibes !== undefined
        ? sanitizeStringList(body.concertVibes, 4, 36)
        : undefined;

    const cardTheme =
      typeof body.cardTheme === "string"
        ? parseCardTheme(body.cardTheme)
        : undefined;

    const updated = await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        displayName,
        bio,
        avatarColor: rawColor,
        ...(clubName !== undefined ? { clubName: clubName || null } : {}),
        ...(anthemSong !== undefined ? { anthemSong: anthemSong || null } : {}),
        ...(favoriteArtists !== undefined
          ? { favoriteArtists: JSON.stringify(favoriteArtists) }
          : {}),
        ...(concertVibes !== undefined
          ? { concertVibes: JSON.stringify(concertVibes) }
          : {}),
        ...(cardTheme !== undefined ? { cardTheme } : {}),
        ...(normalizedAvatar !== undefined
          ? { avatarConfig: JSON.stringify(normalizedAvatar) }
          : {}),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        bio: true,
        avatarColor: true,
        clubName: true,
        favoriteArtists: true,
        concertVibes: true,
        anthemSong: true,
        cardTheme: true,
        avatarConfig: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        username: updated.username,
        displayName: updated.displayName,
        role: updated.role,
        bio: updated.bio,
        avatarColor: updated.avatarColor,
        clubName: updated.clubName ?? "",
        favoriteArtists: parseStringArray(updated.favoriteArtists).slice(0, 3),
        concertVibes: parseStringArray(updated.concertVibes).slice(0, 4),
        anthemSong: updated.anthemSong ?? "",
        cardTheme: parseCardTheme(updated.cardTheme),
        avatarConfig: parseAvatarConfig(
          updated.avatarConfig,
          updated.avatarColor
        ),
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("PATCH /api/profile failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกโปรไฟล์ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
