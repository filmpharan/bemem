import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getCurrentUser, isAdminAuthorized } from "@/lib/auth";

export async function GET() {
  await connection();

  try {
    const [user, isAdmin] = await Promise.all([
      getCurrentUser(),
      isAdminAuthorized(),
    ]);
    return NextResponse.json({ user, isAdmin });
  } catch (error) {
    console.error("GET /api/auth/me failed:", error);
    return NextResponse.json({ user: null, isAdmin: false });
  }
}
