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
import { mapSpecialEventToDTO } from "@/lib/special-events-query";

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function removeUnusedCoverBlob(oldUrl: string | null | undefined) {
  if (!oldUrl || !isVercelBlobUrl(oldUrl)) return;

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
    const existing = await prisma.specialEvent.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "ไม่พบข้อมูล Event" }, { status: 404 });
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
          { error: "กรุณาเลือกไฟล์รูปภาพปก Event" },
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

      const safeId = existing.id.replace(/[^a-zA-Z0-9_-]/g, "");
      const pathname = `event-covers/${safeId}-${Date.now()}.${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      nextUrl = await uploadPublicBlob(pathname, buffer, file.type);
    }

    const updated = await prisma.specialEvent.update({
      where: { id: existing.id },
      data: { coverImageUrl: nextUrl },
    });

    if (existing.coverImageUrl && existing.coverImageUrl !== nextUrl) {
      await removeUnusedCoverBlob(existing.coverImageUrl);
    }

    return NextResponse.json({
      event: mapSpecialEventToDTO(updated),
    });
  } catch (error) {
    if (error instanceof MissingBlobTokenError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("POST /api/special-events/[id]/cover failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปโหลดภาพปก Event ได้ในขณะนี้" },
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
      return NextResponse.json({ error: "ไม่พบข้อมูล Event" }, { status: 404 });
    }

    const updated = await prisma.specialEvent.update({
      where: { id: existing.id },
      data: { coverImageUrl: null },
    });

    await removeUnusedCoverBlob(existing.coverImageUrl);

    return NextResponse.json({
      event: mapSpecialEventToDTO(updated),
    });
  } catch (error) {
    console.error("DELETE /api/special-events/[id]/cover failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถล้างภาพปก Event ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
