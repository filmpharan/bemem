import { NextRequest, NextResponse } from "next/server";
import { getPublicUserProfile } from "@/lib/profile-query";

interface RouteContext {
  params: Promise<{ username: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { username } = await context.params;

  try {
    const data = await getPublicUserProfile(username);
    if (!data) {
      return NextResponse.json(
        { error: "ไม่พบโปรไฟล์ผู้ใช้นี้" },
        { status: 404 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error(`GET /api/users/${username} failed:`, error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลโปรไฟล์ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
