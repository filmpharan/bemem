"use client";

import { Music2, X } from "lucide-react";
import type { ArtistCoverCardItem } from "@/components/events/ArtistCoverStrip";
import { PortraitCardFrame } from "@/components/events/PortraitCardFrame";
import { useDragScroll } from "@/hooks/useDragScroll";
import { cn } from "@/lib/utils";

export interface SingerBandStripProps {
  artists: ArtistCoverCardItem[];
  selectedArtistName: string;
  onSelectArtist: (artistName: string) => void;
  isFavorited: (artistId: string) => boolean;
  onToggleFavorite: (artistId: string) => void;
}

export function SingerBandStrip({
  artists,
  selectedArtistName,
  onSelectArtist,
  isFavorited,
  onToggleFavorite,
}: SingerBandStripProps) {
  const { ref, dragClassName, handlers } = useDragScroll<HTMLDivElement>();

  return (
    <section aria-label="Singer and Band" className="space-y-2">
      {/* Clean Borderless Section Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-violet-500/20 text-violet-400">
            <Music2 className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-base font-extrabold tracking-tight text-white">
            Singer and Band
          </h2>
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-zinc-400">
            {artists.length}
          </span>
        </div>

        {selectedArtistName ? (
          <button
            type="button"
            onClick={() => onSelectArtist("")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FF5F1F]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#FF8C5A] transition-colors duration-200 hover:bg-[#FF5F1F]/30"
          >
            <X className="h-3 w-3" />
            ล้างศิลปิน
          </button>
        ) : (
          <span className="text-[11px] font-medium text-zinc-500">
            แตะเพื่อดูทัวร์บนแผนที่
          </span>
        )}
      </div>

      {artists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-6 text-center text-xs text-zinc-500">
          ยังไม่มีข้อมูลศิลปินในระบบ
        </div>
      ) : (
        <div className="relative -mx-1">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-[#09090B] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-7 bg-gradient-to-l from-[#09090B] to-transparent"
          />

          <div
            ref={ref}
            {...handlers}
            className={cn(
              "no-scrollbar flex snap-x snap-mandatory items-center gap-2.5 overflow-x-auto px-2 py-1.5",
              dragClassName
            )}
          >
            {artists.map((artist) => {
              const isActive =
                selectedArtistName.toLowerCase() === artist.name.toLowerCase();

              return (
                <PortraitCardFrame
                  key={artist.id}
                  title={artist.name}
                  coverImageUrl={artist.coverImageUrl}
                  badgeText={String(artist.eventCount)}
                  isActive={isActive}
                  showHeart
                  isFavorited={isFavorited(artist.id)}
                  onToggleFavorite={() => onToggleFavorite(artist.id)}
                  onClick={() => onSelectArtist(isActive ? "" : artist.name)}
                  ariaLabel={`${artist.name} (${artist.eventCount} งาน)`}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
