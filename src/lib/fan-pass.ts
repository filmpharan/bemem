export type CardTheme =
  | "lime-arena"
  | "rock-stage"
  | "tpop-candy"
  | "indie-sunset";

export interface AvatarConfig {
  baseColor: string;
}

export interface FanRank {
  level: number;
  title: string;
}

export const CONCERT_VIBE_PRESETS: string[] = [
  "🔥 สายติดรั้วหน้าเวที",
  "🎤 สายร้องตามทุกเพลง",
  "🍻 สายชิลลานเบียร์",
  "📸 สายตากล้อง",
  "🚗 สายทัวร์ต่างจังหวัด",
  "🕺 สายเต้นยับ",
  "Rock",
  "Indie",
  "T-Pop",
  "Hip-Hop",
  "Pop",
  "ลูกทุ่ง/หมอลำ",
];

export const CARD_THEMES: Array<{
  id: CardTheme;
  name: string;
  subtitle: string;
  swatchClass: string;
}> = [
  {
    id: "lime-arena",
    name: "Lime Arena",
    subtitle: "เขียวมะนาวซิกเนเจอร์",
    swatchClass: "bg-gradient-to-br from-[#D9F99D] via-[#A3E635] to-[#65A30D]",
  },
  {
    id: "rock-stage",
    name: "Rock Stage",
    subtitle: "ดำเข้มไฟแดงสายร็อก",
    swatchClass: "bg-gradient-to-br from-[#1E2433] via-[#27272A] to-[#DC2626]",
  },
  {
    id: "tpop-candy",
    name: "T-Pop Candy",
    subtitle: "ชมพูพาสเทลลาเวนเดอร์",
    swatchClass: "bg-gradient-to-br from-[#FBCFE8] via-[#E9D5FF] to-[#A855F7]",
  },
  {
    id: "indie-sunset",
    name: "Indie Sunset",
    subtitle: "ส้มพีชอุ่นยามเย็น",
    swatchClass: "bg-gradient-to-br from-[#FED7AA] via-[#FDBA74] to-[#F97316]",
  },
];

const VALID_THEMES = new Set<string>(CARD_THEMES.map((t) => t.id));
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function getDefaultAvatarConfig(fallbackColor = "#A3E635"): AvatarConfig {
  return {
    baseColor: HEX_COLOR_REGEX.test(fallbackColor) ? fallbackColor : "#A3E635",
  };
}

export function normalizeAvatarConfig(
  raw: unknown,
  fallbackColor = "#A3E635"
): AvatarConfig {
  const def = getDefaultAvatarConfig(fallbackColor);
  if (!raw || typeof raw !== "object") return def;
  const obj = raw as Record<string, unknown>;
  const rawColor =
    typeof obj.baseColor === "string" ? obj.baseColor.trim() : "";

  return {
    baseColor: HEX_COLOR_REGEX.test(rawColor) ? rawColor : def.baseColor,
  };
}

export function parseAvatarConfig(
  rawJson: string | null | undefined,
  fallbackColor = "#A3E635"
): AvatarConfig {
  if (!rawJson) return getDefaultAvatarConfig(fallbackColor);
  try {
    return normalizeAvatarConfig(JSON.parse(rawJson), fallbackColor);
  } catch {
    return getDefaultAvatarConfig(fallbackColor);
  }
}

export function parseCardTheme(raw: string | null | undefined): CardTheme {
  if (raw && VALID_THEMES.has(raw)) {
    return raw as CardTheme;
  }
  return "lime-arena";
}

export function parseStringArray(rawJson: string | null | undefined): string[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function computeFanRank(totalFavorites: number): FanRank {
  if (totalFavorites >= 10) {
    return { level: 3, title: "เทพเจ้าบัตรคอน" };
  }
  if (totalFavorites >= 3) {
    return { level: 2, title: "สายลุยตัวตึง" };
  }
  return { level: 1, title: "มือใหม่หน้าเวที" };
}
