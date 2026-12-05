import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import { listCoverBlobs, type UploadedCoverFile } from "@/lib/blob-storage";

export type { UploadedCoverFile };

export async function GET() {
  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์แอดมิน กรุณาปลดล็อกหน้าแอดมินก่อน" },
        { status: 403 }
      );
    }

    const covers = await listCoverBlobs();
    return NextResponse.json({ covers });
  } catch (error) {
    console.error("GET /api/uploads/covers failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายการภาพปกที่เคยอัปโหลดได้" },
      { status: 500 }
    );
  }
}
