import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import {
  deleteBlobUrl,
  isAllowedCoverUrl,
  isVercelBlobUrl,
  MissingBlobTokenError,
  uploadPublicBlob,
} from "@/lib/blob-storage";
import { prisma } from "@/lib/prisma";

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function removeUnusedCoverBlob(oldUrl: string | null | undefined) {
  if (!oldUrl || !isVercelBlobUrl(oldUrl)) return;

  // Keep blob if another artist or special event still references it
  const [artistRefs, eventRefs] = await Promise.all([
    prisma.artist.count({ where: { coverImageUrl: oldUrl } }),
    prisma.specialEvent.count({ where: { coverImageUrl: oldUrl } }),
  ]);
  if (artistRefs > 0 || eventRefs > 0) return;

  await deleteBlobUrl(oldUrl);
}

export async function POST(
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
    const artist = await prisma.artist.findUnique({
      where: { id },
      select: { id: true, name: true, coverImageUrl: true },
    });

    if (!artist) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูลศิลปินที่ต้องการอัปเดต" },
        { status: 404 }
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    let nextUrl = "";

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { coverImageUrl?: unknown };
      const picked =
        typeof body.coverImageUrl === "string" ? body.coverImageUrl.trim() : "";

      if (!isAllowedCoverUrl(picked)) {
        return NextResponse.json(
          { error: "URL ภาพปกที่เลือกไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      nextUrl = picked;
    } else {
      const formData = await request.formData();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "กรุณาเลือกไฟล์รูปภาพปกศิลปิน" },
          { status: 400 }
        );
      }

      const ext = MIME_TO_EXT[file.type];
      if (!ext) {
        return NextResponse.json(
          { error: "รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP เท่านั้น" },
          { status: 400 }
        );
      }

      if (file.size > MAX_COVER_BYTES) {
        return NextResponse.json(
          { error: "ขนาดไฟล์ต้องไม่เกิน 5MB" },
          { status: 400 }
        );
      }

      const safeId = artist.id.replace(/[^a-zA-Z0-9_-]/g, "");
      const pathname = `artist-covers/${safeId}-${Date.now()}.${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      nextUrl = await uploadPublicBlob(pathname, buffer, file.type);
    }

    const updated = await prisma.artist.update({
      where: { id: artist.id },
      data: { coverImageUrl: nextUrl },
      select: {
        id: true,
        name: true,
        coverImageUrl: true,
        _count: { select: { events: true } },
      },
    });

    if (artist.coverImageUrl && artist.coverImageUrl !== nextUrl) {
      await removeUnusedCoverBlob(artist.coverImageUrl);
    }

    return NextResponse.json({ artist: updated });
  } catch (error) {
    if (error instanceof MissingBlobTokenError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("POST /api/artists/[id]/cover failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปโหลดภาพปกศิลปินได้ในขณะนี้" },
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
    const artist = await prisma.artist.findUnique({
      where: { id },
      select: { id: true, coverImageUrl: true },
    });

    if (!artist) {
      return NextResponse.json({ error: "ไม่พบข้อมูลศิลปิน" }, { status: 404 });
    }

    const updated = await prisma.artist.update({
      where: { id: artist.id },
      data: { coverImageUrl: null },
      select: {
        id: true,
        name: true,
        coverImageUrl: true,
        _count: { select: { events: true } },
      },
    });

    await removeUnusedCoverBlob(artist.coverImageUrl);

    return NextResponse.json({ artist: updated });
  } catch (error) {
    console.error("DELETE /api/artists/[id]/cover failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถล้างภาพปกศิลปินได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
