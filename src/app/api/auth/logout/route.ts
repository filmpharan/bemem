import { NextResponse } from "next/server";
import { clearAdminCookie, clearSessionCookie } from "@/lib/auth";

export async function POST() {
  await Promise.all([clearSessionCookie(), clearAdminCookie()]);
  return NextResponse.json({ loggedOut: true });
}
