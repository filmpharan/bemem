import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import {
  DEFAULT_GEMINI_MODEL,
  MissingGeminiApiKeyError,
} from "@/lib/gemini";
import {
  flattenDailyLineup,
  sanitizeDailyLineupInput,
} from "@/lib/special-events-query";
import { normalizeThaiProvinceName } from "@/lib/thai-provinces";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FALLBACK_MODELS = ["gemini-3.1-flash-lite", "gemini-2.5-flash"];

const SPECIAL_EVENT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "ชื่อเทศกาลดนตรี หรือชื่อ Event หลัก",
    },
    startDate: {
      type: Type.STRING,
      description:
        "วันเริ่มต้นในรูปแบบ ค.ศ. YYYY-MM-DD (แปลง พ.ศ. เป็น ค.ศ. โดยลบ 543)",
    },
    endDate: {
      type: Type.STRING,
      description: "วันสิ้นสุดในรูปแบบ ค.ศ. YYYY-MM-DD (ถ้างานวันเดียวให้เท่ากับ startDate)",
    },
    venueName: {
      type: Type.STRING,
      description: "ชื่อสถานที่จัดงาน ลานคอนเสิร์ต ฮอลล์ หรือโรงแรม",
    },
    district: {
      type: Type.STRING,
      description: "ชื่ออำเภอหรือเขตภาษาไทย (ถ้าทราบ เช่น เขตปทุมวัน, อำเภอเมืองเชียงใหม่)",
    },
    province: {
      type: Type.STRING,
      description: "ชื่อจังหวัดภาษาไทยอย่างเป็นทางการจาก 77 จังหวัด",
    },
    lat: {
      type: Type.NUMBER,
      description:
        "ละติจูด (Latitude) โดยประมาณของสถานที่จัดงานในประเทศไทย (5.5 ถึง 20.5) หากไม่มั่นใจให้ใส่ 0",
    },
    lng: {
      type: Type.NUMBER,
      description:
        "ลองจิจูด (Longitude) โดยประมาณของสถานที่จัดงานในประเทศไทย (97.3 ถึง 105.7) หากไม่มั่นใจให้ใส่ 0",
    },
    description: {
      type: Type.STRING,
      description: "สรุปรายละเอียดงานสั้นๆ 1-2 ประโยค (ราคาบัตร เวลาเปิดประตู หรือธีมงาน)",
    },
    dailyLineup: {
      type: Type.ARRAY,
      description: "รายชื่อศิลปิน/วงดนตรีแยกตามแต่ละวันแสดง",
      items: {
        type: Type.OBJECT,
        properties: {
          date: {
            type: Type.STRING,
            description: "วันที่แสดง ค.ศ. YYYY-MM-DD (หากไม่ระบุวันที่แน่นอนให้ใส่ค่าว่าง)",
          },
          label: {
            type: Type.STRING,
            description: "ชื่อวัน เช่น Day 1, Day 2 หรือ คืนที่ 1",
          },
          bands: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "รายชื่อวงดนตรีหรือศิลปินที่ขึ้นแสดงในวันนั้นๆ",
          },
        },
        required: ["date", "label", "bands"],
      },
    },
  },
  required: [
    "title",
    "startDate",
    "endDate",
    "venueName",
    "district",
    "province",
    "lat",
    "lng",
    "description",
    "dailyLineup",
  ],
};

const SYSTEM_PROMPT = `คุณคือผู้ช่วยจัดการข้อมูลเทศกาลดนตรีและคอนเสิร์ตหลายวันในประเทศไทย
หน้าที่ของคุณคือแยกข้อมูล Event อย่างแม่นยำจากภาพโปสเตอร์หรือข้อความตารางงาน:
1. แยกศิลปิน/วงดนตรีตามแต่ละวันแสดงลงใน dailyLineup (เช่น Day 1, Day 2, Day 3 พร้อมวันที่ YYYY-MM-DD)
2. ระบุ venueName, district, และ province (จังหวัดภาษาไทยอย่างเป็นทางการ)
3. ประมาณพิกัด lat/lng ของสถานที่จัดงานในประเทศไทย (ถ้าเป็นสถานที่ดัง เช่น อิมแพ็ค เมืองทองธานี, ราชมังคลากีฬาสถาน, ไบเทค บางนา, โบนันซ่า เขาใหญ่ ฯลฯ ให้ระบุพิกัดจริงที่แม่นยำ)
4. แปลงปี พ.ศ. เป็น ค.ศ. เสมอ`;

async function callGeminiExtract(
  contents: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  >
) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingGeminiApiKeyError();
  }

  const ai = new GoogleGenAI({ apiKey });
  const preferredModel =
    process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const modelsToTry = Array.from(
    new Set([preferredModel, ...FALLBACK_MODELS])
  );

  let lastError: unknown = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: contents }],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseSchema: SPECIAL_EVENT_SCHEMA,
          temperature: 0.15,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) throw new Error("Empty Gemini response");
      return JSON.parse(rawText) as Record<string, unknown>;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError ?? new Error("Gemini extraction failed");
}

export async function POST(request: NextRequest) {
  try {
    const authorized = await isAdminAuthorized();
    if (!authorized) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์แอดมิน กรุณาปลดล็อกหน้าแอดมินก่อน" },
        { status: 403 }
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const extraText = formData.get("text");

      if (file instanceof File && file.size > 0) {
        const mime = file.type.toLowerCase();
        if (!ALLOWED_MIME_TYPES.has(mime)) {
          return NextResponse.json(
            { error: "รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP เท่านั้น" },
            { status: 400 }
          );
        }
        if (file.size > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: "ขนาดไฟล์รูปภาพต้องไม่เกิน 10MB" },
            { status: 400 }
          );
        }
        const buf = Buffer.from(await file.arrayBuffer());
        parts.push({
          inlineData: {
            mimeType: mime === "image/jpg" ? "image/jpeg" : mime,
            data: buf.toString("base64"),
          },
        });
      }

      if (typeof extraText === "string" && extraText.trim()) {
        parts.push({ text: extraText.trim() });
      }
    } else {
      const body = (await request.json()) as { text?: unknown };
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (text) {
        parts.push({ text });
      }
    }

    if (parts.length === 0) {
      return NextResponse.json(
        { error: "กรุณาอัปโหลดรูปโปสเตอร์ Event หรือวางข้อความตารางไลน์อัปก่อนสแกน" },
        { status: 400 }
      );
    }

    parts.push({
      text: "กรุณาสกัดข้อมูล Event, ไลน์อัปแยกตามวัน, สถานที่, จังหวัด และพิกัด lat/lng เป็น JSON",
    });

    const extracted = await callGeminiExtract(parts);

    const rawProvince =
      typeof extracted.province === "string" ? extracted.province.trim() : "";
    const normalizedProvince =
      normalizeThaiProvinceName(rawProvince) || rawProvince || "กรุงเทพมหานคร";

    const dailyLineup = sanitizeDailyLineupInput(extracted.dailyLineup);
    const latNum = Number(extracted.lat);
    const lngNum = Number(extracted.lng);
    const validLat =
      Number.isFinite(latNum) && latNum >= 5.5 && latNum <= 20.5
        ? Number(latNum.toFixed(6))
        : null;
    const validLng =
      Number.isFinite(lngNum) && lngNum >= 97.3 && lngNum <= 105.7
        ? Number(lngNum.toFixed(6))
        : null;

    const todayStr = new Date().toISOString().slice(0, 10);
    const startDate =
      typeof extracted.startDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(extracted.startDate.trim())
        ? extracted.startDate.trim()
        : dailyLineup[0]?.date || todayStr;
    const endDate =
      typeof extracted.endDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(extracted.endDate.trim())
        ? extracted.endDate.trim()
        : dailyLineup[dailyLineup.length - 1]?.date || startDate;

    return NextResponse.json({
      extracted: {
        title: typeof extracted.title === "string" ? extracted.title.trim() : "",
        startDate,
        endDate,
        venueName:
          typeof extracted.venueName === "string"
            ? extracted.venueName.trim()
            : "",
        district:
          typeof extracted.district === "string"
            ? extracted.district.trim()
            : "",
        province: normalizedProvince,
        lat: validLat,
        lng: validLng,
        description:
          typeof extracted.description === "string"
            ? extracted.description.trim()
            : "",
        dailyLineup,
        lineup: flattenDailyLineup(dailyLineup),
      },
    });
  } catch (error) {
    if (error instanceof MissingGeminiApiKeyError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/special-events/scan failed:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสแกนและแยกไลน์อัปด้วย AI ได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
