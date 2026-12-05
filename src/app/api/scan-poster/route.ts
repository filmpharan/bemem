import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import { isBlobConfigured, uploadPublicBlob } from "@/lib/blob-storage";
import { MissingGeminiApiKeyError, scanConcertPoster } from "@/lib/gemini";
import { prisma } from "@/lib/prisma";
import { normalizeThaiProvinceName } from "@/lib/thai-provinces";
import { normalizeVenueName } from "@/lib/utils";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export interface ScannedEventWithVenueMatch {
  date: string;
  timeText: string;
  venueName: string;
  district: string;
  province: string;
  notes: string;
  venueStatus: "matched" | "new";
  matchedVenue: {
    id: string;
    name: string;
    district: string;
    province: string;
  } | null;
}

export async function POST(request: NextRequest) {
  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "กรุณาปลดล็อกสิทธิ์แอดมินก่อนใช้งาน" },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "กรุณาอัปโหลดไฟล์รูปภาพโปสเตอร์คอนเสิร์ต" },
        { status: 400 }
      );
    }

    const mimeType = file.type.toLowerCase();
    const ext = ALLOWED_MIME_TYPES[mimeType];
    if (!ext) {
      return NextResponse.json(
        { error: "รองรับเฉพาะไฟล์รูปภาพประเภท JPG, PNG หรือ WEBP เท่านั้น" },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "ขนาดไฟล์รูปภาพต้องไม่เกิน 10MB" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString("base64");
    const normalizedMime = mimeType === "image/jpg" ? "image/jpeg" : mimeType;

    // Scan poster with Gemini Vision
    const extracted = await scanConcertPoster(base64, normalizedMime);

    // Save original poster image to Vercel Blob (if configured)
    let posterUrl: string | null = null;
    if (isBlobConfigured()) {
      const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
      posterUrl = await uploadPublicBlob(
        `posters/${fileName}`,
        buffer,
        normalizedMime
      );
    }

    // Match each extracted venue against existing Venue records
    const enrichedEvents: ScannedEventWithVenueMatch[] = await Promise.all(
      extracted.events.map(async (ev) => {
        const normalizedProvince = normalizeThaiProvinceName(ev.province);
        const normalizedName = normalizeVenueName(ev.venueName);

        let matchedVenue: ScannedEventWithVenueMatch["matchedVenue"] = null;

        if (normalizedName && normalizedProvince) {
          const found = await prisma.venue.findUnique({
            where: {
              normalizedName_province: {
                normalizedName,
                province: normalizedProvince,
              },
            },
            select: {
              id: true,
              name: true,
              district: true,
              province: true,
            },
          });

          if (found) {
            matchedVenue = found;
          }
        }

        return {
          date: ev.date,
          timeText: ev.timeText,
          venueName: matchedVenue ? matchedVenue.name : ev.venueName,
          district: ev.district || matchedVenue?.district || "",
          province: normalizedProvince || ev.province,
          notes: ev.notes,
          venueStatus: matchedVenue ? "matched" : "new",
          matchedVenue,
        };
      })
    );

    return NextResponse.json({
      artistName: extracted.artistName,
      posterUrl,
      events: enrichedEvents,
    });
  } catch (error) {
    if (error instanceof MissingGeminiApiKeyError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("POST /api/scan-poster failed:", error);
    const message =
      error instanceof Error && error.message
        ? error.message
        : "ไม่สามารถสแกนโปสเตอร์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
