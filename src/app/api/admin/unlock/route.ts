import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminPasscode, setAdminCookie } from "@/lib/auth";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { passcode?: unknown };
    const passcode =
      typeof body.passcode === "string" ? body.passcode.trim() : "";

    if (!passcode) {
      return NextResponse.json(
        { error: "กรุณากรอกรหัสผ่านแอดมิน" },
        { status: 400 }
      );
    }

    const expected = getAdminPasscode();
    if (!safeCompare(passcode, expected)) {
      return NextResponse.json(
        { error: "รหัสผ่านแอดมินไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง" },
        { status: 401 }
      );
    }

    await setAdminCookie();
    return NextResponse.json({ unlocked: true });
  } catch (error) {
    console.error("POST /api/admin/unlock failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถปลดล็อกสิทธิ์แอดมินได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
