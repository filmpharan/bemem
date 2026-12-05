"use client";

import { Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ArtistCoverCardItem {
  id: string;
  name: string;
  coverImageUrl: string | null;
  eventCount: number;
}

export interface ArtistCoverStripProps {
  artists: ArtistCoverCardItem[];
  selectedArtistName: string;
  onSelectArtist: (artistName: string) => void;
}

export function ArtistCoverStrip({
  artists,
  selectedArtistName,
  onSelectArtist,
}: ArtistCoverStripProps) {
  if (artists.length === 0) return null;

  return (
    <section
      aria-label="TOP CARD FAVORITE"
      className="relative z-20 -mx-1"
    >
      {/* Left & right subtle edge-fade gradients inviting horizontal swipe */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-[#F2F4F8] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-7 bg-gradient-to-l from-[#F2F4F8] to-transparent"
      />

      <div className="no-scrollbar flex snap-x snap-mandatory items-center gap-2.5 overflow-x-auto px-2 py-1.5">
        {/* Compact "ทั้งหมด" reset card when an artist is selected */}
        {selectedArtistName ? (
          <button
            type="button"
            onClick={() => onSelectArtist("")}
            aria-label="แสดงคอนเสิร์ตของศิลปินทั้งหมด"
            className="group relative flex h-[98px] w-[62px] shrink-0 snap-start select-none cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/90 bg-white/85 px-1.5 text-[#5A647A] shadow-[4px_6px_14px_rgba(148,163,188,0.2),inset_2px_2px_5px_rgba(255,255,255,0.95)] transition-all duration-150 hover:text-[#1B2232] active:scale-[0.97] sm:h-[112px] sm:w-[68px]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ECFCCB] text-[#4D7C0F] transition-transform group-hover:scale-105">
              <X className="h-3.5 w-3.5" />
            </span>
            <span className="text-[11px] font-bold leading-tight">ทั้งหมด</span>
          </button>
        ) : null}

        {artists.map((artist) => {
          const isActive =
            selectedArtistName.toLowerCase() === artist.name.toLowerCase();
          const hasCover = Boolean(artist.coverImageUrl);

          return (
            <button
              key={artist.id}
              type="button"
              onClick={() => onSelectArtist(isActive ? "" : artist.name)}
              aria-pressed={isActive}
              title={`${artist.name} (${artist.eventCount} งาน)`}
              className={cn(
                "group relative flex h-[98px] w-[76px] shrink-0 snap-start select-none cursor-pointer flex-col overflow-hidden rounded-2xl text-left transition-all duration-200 active:scale-[0.97] sm:h-[112px] sm:w-[86px]",
                isActive
                  ? "ring-2 ring-[#9EE617] ring-offset-2 ring-offset-[#F2F4F8] shadow-[0_0_16px_rgba(158,230,23,0.45),0_6px_14px_rgba(101,163,13,0.2)]"
                  : "border border-white/90 bg-[#F8FAFC] shadow-[4px_6px_14px_rgba(148,163,188,0.2),inset_2px_2px_6px_rgba(255,255,255,0.96)] hover:-translate-y-0.5 hover:shadow-[6px_10px_18px_rgba(148,163,188,0.26)]"
              )}
            >
              {/* Event Count Badge (Top-Right) */}
              <span
                className={cn(
                  "absolute right-1.5 top-1.5 z-10 inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none shadow-xs",
                  isActive
                    ? "bg-[#9EE617] text-[#162404]"
                    : hasCover
                      ? "bg-[#1B2232]/75 text-white backdrop-blur-xs"
                      : "bg-[#ECFCCB] text-[#3F6212]"
                )}
              >
                {artist.eventCount}
              </span>

              {hasCover ? (
                /* Uploaded Cover State: Full-bleed cover image + crisp bottom name */
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={artist.coverImageUrl!}
                    alt={artist.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/45 to-transparent px-1.5 pb-1.5 pt-5">
                    <p className="truncate text-center text-[11px] font-bold leading-tight text-white drop-shadow-xs">
                      {artist.name}
                    </p>
                  </div>
                </>
              ) : (
                /* Phase 1 Default State: Clean tactile 3D Claymorphism empty frame */
                <div
                  className={cn(
                    "flex h-full w-full flex-col items-center justify-center p-1.5",
                    isActive
                      ? "bg-gradient-to-b from-[#F7FEE7] to-[#ECFCCB]"
                      : "bg-gradient-to-b from-[#FFFFFF] to-[#EEF2F7]"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-full w-full flex-col items-center justify-center rounded-xl border border-dashed px-1.5 pt-3 text-center transition-colors",
                      isActive
                        ? "border-[#84CC16]/70 bg-white/60"
                        : "border-[#CBD5E1]/90 bg-white/55 group-hover:border-[#94A3B8]"
                    )}
                  >
                    {isActive ? (
                      <Sparkles className="mb-1 h-3 w-3 shrink-0 text-[#65A30D]" />
                    ) : null}
                    <span
                      className={cn(
                        "line-clamp-3 break-words text-[11px] font-bold leading-snug",
                        isActive ? "text-[#365314]" : "text-[#1B2232]"
                      )}
                    >
                      {artist.name}
                    </span>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
