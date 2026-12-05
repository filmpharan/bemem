import { getBangkokStartOfTodayDate, type EventScope } from "@/lib/events-query";
import { prisma } from "@/lib/prisma";

export interface DailyLineupEntry {
  date: string; // YYYY-MM-DD (or empty if unspecified)
  label: string; // e.g., "Day 1", "คืนที่ 1"
  bands: string[];
}

export interface SpecialEventDTO {
  id: string;
  title: string;
  coverImageUrl: string | null;
  startDate: string;
  endDate: string;
  venueName: string;
  district: string;
  province: string;
  lat: number | null;
  lng: number | null;
  lineup: string;
  dailyLineup: DailyLineupEntry[];
  description: string;
  organizer: string | null;
  createdAt: string;
}

export function parseLineupList(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseDailyLineup(
  rawJson: string | null | undefined
): DailyLineupEntry[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    const result: DailyLineupEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const date = typeof obj.date === "string" ? obj.date.trim() : "";
      const label = typeof obj.label === "string" ? obj.label.trim() : "";
      const bands = Array.isArray(obj.bands)
        ? obj.bands
            .filter((b): b is string => typeof b === "string")
            .map((b) => b.trim())
            .filter(Boolean)
        : [];
      if (date || label || bands.length > 0) {
        result.push({ date, label, bands });
      }
    }
    return result;
  } catch {
    return [];
  }
}

export function sanitizeDailyLineupInput(input: unknown): DailyLineupEntry[] {
  if (!Array.isArray(input)) return [];
  const result: DailyLineupEntry[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const date =
      typeof obj.date === "string" ? obj.date.trim().slice(0, 20) : "";
    const label =
      typeof obj.label === "string" ? obj.label.trim().slice(0, 40) : "";
    const rawBands = Array.isArray(obj.bands)
      ? obj.bands
      : typeof obj.bands === "string"
        ? parseLineupList(obj.bands)
        : [];
    const bands = rawBands
      .filter((b): b is string => typeof b === "string")
      .map((b) => b.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 40);
    if (date || label || bands.length > 0) {
      result.push({ date, label, bands });
    }
  }
  return result.slice(0, 14);
}

export function flattenDailyLineup(entries: DailyLineupEntry[]): string {
  const seen = new Set<string>();
  const all: string[] = [];
  for (const day of entries) {
    for (const band of day.bands) {
      const key = band.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        all.push(band);
      }
    }
  }
  return all.join(", ");
}

export function getEventDurationDays(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 1;
  return Math.max(1, Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1);
}

export function mapSpecialEventToDTO(row: {
  id: string;
  title: string;
  coverImageUrl: string | null;
  startDate: Date;
  endDate: Date;
  venueName: string;
  district: string;
  province: string;
  lat: number | null;
  lng: number | null;
  lineup: string;
  dailyLineup: string;
  description: string;
  organizer: string | null;
  createdAt: Date;
}): SpecialEventDTO {
  return {
    id: row.id,
    title: row.title,
    coverImageUrl: row.coverImageUrl,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate.toISOString(),
    venueName: row.venueName,
    district: row.district,
    province: row.province,
    lat: row.lat,
    lng: row.lng,
    lineup: row.lineup,
    dailyLineup: parseDailyLineup(row.dailyLineup),
    description: row.description,
    organizer: row.organizer,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function querySpecialEvents(
  scope: EventScope = "upcoming"
): Promise<SpecialEventDTO[]> {
  const startOfToday = getBangkokStartOfTodayDate();
  const where =
    scope === "upcoming"
      ? { endDate: { gte: startOfToday } }
      : scope === "past"
        ? { endDate: { lt: startOfToday } }
        : undefined;

  const rows = await prisma.specialEvent.findMany({
    where,
    orderBy:
      scope === "past"
        ? [{ endDate: "desc" }, { createdAt: "desc" }]
        : [{ startDate: "asc" }, { createdAt: "desc" }],
  });

  return rows.map(mapSpecialEventToDTO);
}
