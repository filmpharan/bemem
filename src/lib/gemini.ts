import { GoogleGenAI, Type, type Schema } from "@google/genai";

export interface ExtractedPosterEvent {
  date: string;
  timeText: string;
  venueName: string;
  district: string;
  province: string;
  notes: string;
}

export interface ExtractedPosterResult {
  artistName: string;
  events: ExtractedPosterEvent[];
}

export class MissingGeminiApiKeyError extends Error {
  constructor() {
    super(
      "ยังไม่ได้ตั้งค่า GEMINI_API_KEY กรุณาเพิ่ม GEMINI_API_KEY ในไฟล์ .env.local ที่โฟลเดอร์หลักของโปรเจกต์ แล้วรีสตาร์ทเซิร์ฟเวอร์ (npm run dev)"
    );
    this.name = "MissingGeminiApiKeyError";
  }
}

const POSTER_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    artistName: {
      type: Type.STRING,
      description: "ชื่อศิลปินหรือวงดนตรีหลักบนโปสเตอร์คอนเสิร์ต",
    },
    events: {
      type: Type.ARRAY,
      description: "รายการตารางคอนเสิร์ตทั้งหมดที่ปรากฏบนโปสเตอร์",
      items: {
        type: Type.OBJECT,
        properties: {
          date: {
            type: Type.STRING,
            description:
              "วันที่จัดงานในรูปแบบ ค.ศ. YYYY-MM-DD (แปลง พ.ศ. เป็น ค.ศ. โดยลบ 543 เช่น พ.ศ. 2569 -> 2026)",
          },
          timeText: {
            type: Type.STRING,
            description:
              "เวลาแสดง เช่น 21:00 หรือ 21:30 น. หากไม่ระบุบนโปสเตอร์ให้ใส่ค่าว่าง",
          },
          venueName: {
            type: Type.STRING,
            description: "ชื่อร้าน ผับ บาร์ ลานจัดงาน หรือชื่อเทศกาลดนตรี",
          },
          district: {
            type: Type.STRING,
            description:
              "ชื่ออำเภอหรือเขต หากระบุหรืออนุมานได้ชัดเจน (เช่น อำเภอเมืองเชียงใหม่, เขตปทุมวัน) หากไม่ทราบให้ใส่ค่าว่าง",
          },
          province: {
            type: Type.STRING,
            description:
              "ชื่อจังหวัดภาษาไทยอย่างเป็นทางการจาก 77 จังหวัด (เช่น กรุงเทพมหานคร, เชียงใหม่, นครราชสีมา, ชลบุรี, ภูเก็ต)",
          },
          notes: {
            type: Type.STRING,
            description:
              "รายละเอียดเพิ่มเติม เช่น เปิดประตู 19:00, บัตรราคา, งานปิด หรือชื่อเฟสติวัล หากไม่มีให้ใส่ค่าว่าง",
          },
        },
        required: [
          "date",
          "timeText",
          "venueName",
          "district",
          "province",
          "notes",
        ],
      },
    },
  },
  required: ["artistName", "events"],
};

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODELS = ["gemini-3.1-flash-lite"];

export async function scanConcertPoster(
  imageBase64: string,
  mimeType: string
): Promise<ExtractedPosterResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingGeminiApiKeyError();
  }

  const ai = new GoogleGenAI({ apiKey });
  const configuredModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const candidateModels = Array.from(
    new Set([configuredModel, ...FALLBACK_GEMINI_MODELS])
  );

  const now = new Date();
  const currentYearCE = now.getFullYear();
  const currentYearBE = currentYearCE + 543;
  const currentMonth = now.getMonth() + 1;

  const prompt = [
    "คุณคือผู้เชี่ยวชาญในการอ่านโปสเตอร์ตารางทัวร์คอนเสิร์ตของศิลปินไทย",
    "โปรดวิเคราะห์รูปโปสเตอร์นี้และดึงข้อมูลตารางงานทั้งหมดออกมาเป็น JSON ตาม Schema ที่กำหนดอย่างละเอียดและแม่นยำ:",
    `- วันที่ปัจจุบันคือ เดือน ${currentMonth} ปี ค.ศ. ${currentYearCE} (พ.ศ. ${currentYearBE})`,
    "- แปลงวันที่ทุกงานเป็นรูปแบบ ค.ศ. YYYY-MM-DD เท่านั้น หากบนโปสเตอร์เป็น พ.ศ. (เช่น 2569 หรือ 69) ให้แปลงเป็น ค.ศ. โดยลบ 543",
    `- หากโปสเตอร์ไม่ระบุปี ให้ใช้ปี ค.ศ. ${currentYearCE} (หรือ ${currentYearCE + 1} หากเดือนบนโปสเตอร์ผ่านไปแล้วชัดเจน)`,
    "- แปลงชื่อย่อจังหวัดเป็นชื่อจังหวัดภาษาไทยอย่างเป็นทางการจาก 77 จังหวัดเสมอ เช่น กทม./กรุงเทพ -> กรุงเทพมหานคร, โคราช -> นครราชสีมา, อยุธยา -> พระนครศรีอยุธยา, พัทยา -> ชลบุรี, หาดใหญ่ -> สงขลา",
    "- หากโปสเตอร์ระบุสถานที่เด่นในอำเภอชัดเจน เช่น พัทยา (อำเภอบางละมุง), หาดใหญ่ (อำเภอหาดใหญ่), หัวหิน (อำเภอหัวหิน) สามารถใส่ district ได้ แต่ถ้าไม่แน่ใจให้ใส่ค่าว่าง",
    "- ห้ามเดางานที่ไม่มีบนโปสเตอร์ หากอ่านไม่ชัดเจนให้ใส่เฉพาะข้อความที่เห็นจริง",
  ].join("\n");

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
    null;
  let lastError: unknown = null;

  for (const model of candidateModels) {
    try {
      response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
              { text: prompt },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: POSTER_RESPONSE_SCHEMA,
          temperature: 0.1,
        },
      });
      break;
    } catch (err) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      // Retry with fallback model only on 404 (retired/not found) or 503 (high demand)
      if (status !== 404 && status !== 503) {
        throw err;
      }
    }
  }

  if (!response) {
    throw lastError instanceof Error
      ? lastError
      : new Error("ไม่สามารถเชื่อมต่อโมเดล Gemini ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง");
  }

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error("AI ไม่สามารถอ่านข้อมูลจากโปสเตอร์นี้ได้ กรุณาลองใช้รูปที่ชัดเจนขึ้น");
  }

  let parsed: ExtractedPosterResult;
  try {
    parsed = JSON.parse(rawText) as ExtractedPosterResult;
  } catch {
    throw new Error("รูปแบบผลลัพธ์จาก AI ไม่ถูกต้อง กรุณาลองสแกนใหม่อีกครั้ง");
  }

  return {
    artistName: typeof parsed.artistName === "string" ? parsed.artistName.trim() : "",
    events: Array.isArray(parsed.events)
      ? parsed.events.map((ev) => ({
          date: typeof ev.date === "string" ? ev.date.trim() : "",
          timeText: typeof ev.timeText === "string" ? ev.timeText.trim() : "",
          venueName: typeof ev.venueName === "string" ? ev.venueName.trim() : "",
          district: typeof ev.district === "string" ? ev.district.trim() : "",
          province: typeof ev.province === "string" ? ev.province.trim() : "",
          notes: typeof ev.notes === "string" ? ev.notes.trim() : "",
        }))
      : [],
  };
}
