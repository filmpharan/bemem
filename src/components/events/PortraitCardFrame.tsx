"use client";

import { Heart, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PortraitCardFrameProps {
  title: string;
  coverImageUrl: string | null;
  badgeText?: string;
  subtitleTag?: string;
  size?: "md" | "lg";
  isActive?: boolean;
  showHeart?: boolean;
  isFavorited?: boolean;
  onToggleFavorite?: () => void;
  onClick: () => void;
  ariaLabel?: string;
}

const POSTER_GRADIENTS = [
  "linear-gradient(155deg, #FF5F1F 0%, #EA580C 52%, #431407 100%)",
  "linear-gradient(155deg, #EC4899 0%, #E11D48 52%, #4C0519 100%)",
  "linear-gradient(155deg, #8B5CF6 0%, #4F46E5 54%, #1E1B4B 100%)",
  "linear-gradient(155deg, #06B6D4 0%, #2563EB 54%, #172554 100%)",
  "linear-gradient(155deg, #10B981 0%, #0D9488 54%, #042F2E 100%)",
  "linear-gradient(155deg, #F59E0B 0%, #D97706 52%, #27272A 100%)",
];

function hashTitle(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getPosterGradient(title: string): string {
  return POSTER_GRADIENTS[hashTitle(title) % POSTER_GRADIENTS.length]!;
}

export function PortraitCardFrame({
  title,
  coverImageUrl,
  badgeText,
  subtitleTag,
  size = "md",
  isActive = false,
  showHeart = false,
  isFavorited = false,
  onToggleFavorite,
  onClick,
  ariaLabel,
}: PortraitCardFrameProps) {
  const hasCover = Boolean(coverImageUrl);
  const hash = hashTitle(title);
  const gradientBg = POSTER_GRADIENTS[hash % POSTER_GRADIENTS.length]!;
  const patternVariant = hash % 3;
  const isLarge = size === "lg";

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      aria-pressed={isActive}
      aria-label={ariaLabel ?? title}
      title={title}
      className={cn(
        "group relative flex shrink-0 snap-start select-none cursor-pointer flex-col overflow-hidden rounded-2xl text-left transition-all duration-300 ease-out active:scale-[0.97]",
        isLarge
          ? "h-[140px] w-[108px] sm:h-[160px] sm:w-[122px]"
          : "h-[104px] w-[80px] sm:h-[118px] sm:w-[90px]",
        isActive
          ? "ring-2 ring-[#FF5F1F]/90 ring-offset-2 ring-offset-[#09090B] shadow-[0_8px_28px_rgba(255,95,31,0.28)]"
          : "border border-white/10 bg-[#16161C] shadow-[0_6px_18px_rgba(0,0,0,0.32)] hover:-translate-y-0.5 hover:border-white/25"
      )}
    >
      {/* Top-Left Favorite Heart Toggle */}
      {showHeart && onToggleFavorite ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          onMouseDown={(e) => e.stopPropagation()}
          aria-label={
            isFavorited
              ? `นำ ${title} ออกจากรายการโปรด`
              : `เพิ่ม ${title} ในรายการโปรด`
          }
          aria-pressed={isFavorited}
          className={cn(
            "absolute z-20 flex cursor-pointer items-center justify-center rounded-full transition-all duration-200 ease-out active:scale-90",
            isLarge ? "left-2 top-2 h-6 w-6" : "left-1.5 top-1.5 h-5 w-5",
            isFavorited
              ? "bg-rose-500 text-white shadow-sm"
              : "bg-black/45 text-white/85 backdrop-blur-xs hover:bg-black/70 hover:text-rose-400"
          )}
        >
          <Heart
            className={isLarge ? "h-3.5 w-3.5" : "h-3 w-3"}
            fill={isFavorited ? "currentColor" : "none"}
            strokeWidth={2.3}
          />
        </button>
      ) : null}

      {/* Top-Right Badge */}
      {badgeText ? (
        <span
          className={cn(
            "pointer-events-none absolute z-10 inline-flex items-center justify-center rounded-full font-extrabold leading-none backdrop-blur-xs",
            isLarge
              ? "right-2 top-2 min-w-[24px] px-2 py-0.5 text-[11px]"
              : "right-1.5 top-1.5 min-w-[20px] px-1.5 py-0.5 text-[10px]",
            isActive
              ? "bg-[#FF5F1F] text-white"
              : "bg-black/55 text-white/95 ring-1 ring-white/15"
          )}
        >
          {badgeText}
        </span>
      ) : null}

      {hasCover ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverImageUrl!}
            alt={title}
            loading="lazy"
            draggable={false}
            className="pointer-events-none h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
          />
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent",
              isLarge ? "px-2 pb-2 pt-8" : "px-1.5 pb-1.5 pt-6"
            )}
          >
            <p
              className={cn(
                "truncate text-center font-extrabold leading-tight tracking-tight text-white drop-shadow-xs",
                isLarge ? "text-xs sm:text-[13px]" : "text-[11px]"
              )}
            >
              {title}
            </p>
          </div>
        </>
      ) : (
        <div
          style={{ background: gradientBg }}
          className={cn(
            "relative flex h-full w-full flex-col justify-end overflow-hidden",
            isLarge ? "p-2.5" : "p-2"
          )}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 100 120"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-20 mix-blend-overlay"
          >
            {patternVariant === 0 ? (
              <>
                <circle cx="82" cy="24" r="34" fill="none" stroke="white" strokeWidth="1.5" />
                <circle cx="82" cy="24" r="20" fill="none" stroke="white" strokeWidth="1" />
                <path d="M8 72 Q 28 52, 48 72 T 92 72" fill="none" stroke="white" strokeWidth="2" />
              </>
            ) : patternVariant === 1 ? (
              <>
                <rect x="14" y="34" width="6" height="22" rx="3" fill="white" />
                <rect x="25" y="24" width="6" height="38" rx="3" fill="white" />
                <rect x="36" y="30" width="6" height="26" rx="3" fill="white" />
                <rect x="47" y="18" width="6" height="46" rx="3" fill="white" />
                <rect x="58" y="28" width="6" height="30" rx="3" fill="white" />
                <rect x="69" y="36" width="6" height="18" rx="3" fill="white" />
              </>
            ) : (
              <>
                <line x1="0" y1="28" x2="100" y2="8" stroke="white" strokeWidth="1.2" />
                <line x1="0" y1="48" x2="100" y2="28" stroke="white" strokeWidth="1.2" />
                <circle cx="22" cy="26" r="14" fill="white" fillOpacity="0.35" />
              </>
            )}
          </svg>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
          />

          <div className="relative z-10 flex flex-col gap-0.5">
            {isActive ? (
              <Sparkles className="h-3 w-3 shrink-0 text-[#FFB347]" />
            ) : null}
            <span
              className={cn(
                "line-clamp-3 break-words font-extrabold leading-[1.15] tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]",
                isLarge ? "text-xs sm:text-[13px]" : "text-[11px]"
              )}
            >
              {title}
            </span>
            {subtitleTag ? (
              <span
                className={cn(
                  "truncate font-bold tracking-wider text-white/75 uppercase",
                  isLarge ? "text-[10px]" : "text-[9px]"
                )}
              >
                {subtitleTag}
              </span>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
