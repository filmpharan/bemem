"use client";

import type { AvatarConfig } from "@/lib/fan-pass";
import { cn } from "@/lib/utils";

export interface ConcertAvatarProps {
  displayName?: string;
  avatarColor?: string;
  fallbackColor?: string;
  config?: Partial<AvatarConfig> | null;
  mode?: "full" | "portrait";
  size?: number;
  className?: string;
}

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function getInitial(name?: string): string {
  const cleaned = (name ?? "").trim();
  if (!cleaned) return "♪";
  return Array.from(cleaned)[0]?.toUpperCase() ?? "♪";
}

/**
 * Clean, zero-dependency 3D Claymorphism initial badge avatar.
 */
export function ConcertAvatar({
  displayName,
  avatarColor,
  fallbackColor,
  config,
  size = 48,
  className,
}: ConcertAvatarProps) {
  const candidate = avatarColor ?? fallbackColor ?? config?.baseColor ?? "#A3E635";
  const bgColor = HEX_COLOR_REGEX.test(candidate) ? candidate : "#A3E635";
  const initial = getInitial(displayName);
  const fontSize = Math.max(13, Math.round(size * 0.44));

  return (
    <div
      role="img"
      aria-label={displayName ? `อวาตาร์ของ ${displayName}` : "อวาตาร์ผู้ใช้"}
      style={{
        width: size,
        height: size,
        backgroundColor: bgColor,
        fontSize,
        boxShadow:
          "inset 3px 3px 6px rgba(255,255,255,0.6), inset -3px -3px 6px rgba(15,23,42,0.16), 0 6px 14px rgba(15,23,42,0.12)",
      }}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center rounded-full border border-white/80 font-extrabold text-[#162404]",
        className
      )}
    >
      <span className="leading-none drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]">
        {initial}
      </span>
    </div>
  );
}
