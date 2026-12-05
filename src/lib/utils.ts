import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes a venue name for deduplication by trimming whitespace,
 * stripping common Thai venue prefixes such as "ร้าน", and lowercasing.
 */
export function normalizeVenueName(name: string): string {
  return name
    .trim()
    .replace(/^(ร้าน|ผับ|บาร์|ลาน)\s*/u, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}
