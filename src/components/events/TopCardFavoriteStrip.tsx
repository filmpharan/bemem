"use client";

import { useMemo } from "react";
import { Calendar, Heart, LocateFixed, Sparkles, X } from "lucide-react";
import type { ArtistCoverCardItem } from "@/components/events/ArtistCoverStrip";
import { PortraitCardFrame } from "@/components/events/PortraitCardFrame";
import type { ActiveUserLocation } from "@/components/map/ThailandMap";
import type { CardFavoriteItem } from "@/hooks/useCardFavorites";
import { useDragScroll } from "@/hooks/useDragScroll";
import type { ConcertEventDTO } from "@/lib/events-query";
import { isSameThaiDistrict } from "@/lib/geo-locate";
import {
  getEventDurationDays,
  type SpecialEventDTO,
} from "@/lib/special-events-query";
import { cn } from "@/lib/utils";

type SmartMode = "favorites" | "nearby" | "today" | "upcoming";

type UnifiedCard =
  | {
      kind: "ARTIST";
      id: string;
      artist: ArtistCoverCardItem;
      badgeText: string;
    }
  | {
      kind: "SPECIAL_EVENT";
      id: string;
      event: SpecialEventDTO;
      badgeText: string;
    };

export interface TopCardFavoriteStripProps {
  artists: ArtistCoverCardItem[];
  catalogEvents: ConcertEventDTO[];
  specialEvents: SpecialEventDTO[];
  cardFavorites: CardFavoriteItem[];
  selectedArtistName: string;
  onSelectArtist: (artistName: string) => void;
  onOpenEvent: (event: SpecialEventDTO) => void;
  activeProvince: string;
  userLocation: ActiveUserLocation | null;
  isFavorited: (
    targetType: "ARTIST" | "SPECIAL_EVENT",
    targetId: string
  ) => boolean;
  onToggleFavorite: (
    targetType: "ARTIST" | "SPECIAL_EVENT",
    targetId: string
  ) => void;
}

function getBangkokTodayBoundsMs(): { startMs: number; endMs: number } {
  const now = new Date();
  const bkkOffsetMs = 7 * 60 * 60 * 1000;
  const bkk = new Date(now.getTime() + bkkOffsetMs);
  const startMs =
    Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate(), 0, 0, 0) -
    bkkOffsetMs;
  const endMs =
    Date.UTC(
      bkk.getUTCFullYear(),
      bkk.getUTCMonth(),
      bkk.getUTCDate() + 1,
      0,
      0,
      0
    ) - bkkOffsetMs;
  return { startMs, endMs };
}

const MODE_META: Record<
  SmartMode,
  { label: string; icon: typeof Heart; pillClass: string }
> = {
  favorites: {
    label: "รายการโปรด",
    icon: Heart,
    pillClass: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
  },
  nearby: {
    label: "ใกล้คุณตอนนี้",
    icon: LocateFixed,
    pillClass: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30",
  },
  today: {
    label: "วันนี้",
    icon: Calendar,
    pillClass: "bg-[#FF5F1F]/20 text-[#FF8C5A] border border-[#FF5F1F]/35",
  },
  upcoming: {
    label: "เร็วๆ นี้",
    icon: Sparkles,
    pillClass: "bg-violet-500/20 text-violet-300 border border-violet-500/30",
  },
};

export function TopCardFavoriteStrip({
  artists,
  catalogEvents,
  specialEvents,
  cardFavorites,
  selectedArtistName,
  onSelectArtist,
  onOpenEvent,
  activeProvince,
  userLocation,
  isFavorited,
  onToggleFavorite,
}: TopCardFavoriteStripProps) {
  const { ref, dragClassName, handlers } = useDragScroll<HTMLDivElement>();

  const { mode, cards } = useMemo<{
    mode: SmartMode;
    cards: UnifiedCard[];
  }>(() => {
    const artistById = new Map(artists.map((a) => [a.id, a]));
    const eventById = new Map(specialEvents.map((ev) => [ev.id, ev]));
    const { startMs: todayStart, endMs: todayEnd } = getBangkokTodayBoundsMs();

    // TIER 1 — User Favorites (Highest Priority)
    if (cardFavorites.length > 0) {
      const favCards: UnifiedCard[] = [];
      for (const fav of cardFavorites) {
        if (fav.targetType === "ARTIST") {
          const artist = artistById.get(fav.targetId);
          if (artist) {
            favCards.push({
              kind: "ARTIST",
              id: `artist-${artist.id}`,
              artist,
              badgeText: String(artist.eventCount),
            });
          }
        } else if (fav.targetType === "SPECIAL_EVENT") {
          const ev = eventById.get(fav.targetId);
          if (ev) {
            const days = getEventDurationDays(ev.startDate, ev.endDate);
            favCards.push({
              kind: "SPECIAL_EVENT",
              id: `event-${ev.id}`,
              event: ev,
              badgeText: `${days} วัน`,
            });
          }
        }
      }
      if (favCards.length > 0) {
        return { mode: "favorites", cards: favCards };
      }
    }

    // TIER 2 — Happening Nearby Now (When No Favorites + Location Available)
    const targetProvince = userLocation?.province || activeProvince || "";
    const targetDistrict = userLocation?.district || "";

    if (targetProvince) {
      const nearbyCards: Array<{ score: number; card: UnifiedCard }> = [];

      for (const ev of specialEvents) {
        if (ev.province === targetProvince) {
          const endMs = new Date(ev.endDate).getTime();
          if (endMs >= todayStart) {
            const days = getEventDurationDays(ev.startDate, ev.endDate);
            nearbyCards.push({
              score: new Date(ev.startDate).getTime(),
              card: {
                kind: "SPECIAL_EVENT",
                id: `event-${ev.id}`,
                event: ev,
                badgeText: `${days} วัน`,
              },
            });
          }
        }
      }

      const bestArtistScore = new Map<string, number>();
      for (const ev of catalogEvents) {
        if (ev.venue.province !== targetProvince) continue;
        const evTime = new Date(ev.eventDate).getTime();
        const isExactDist =
          targetDistrict && isSameThaiDistrict(ev.venue.district, targetDistrict);
        const upcomingPenalty = evTime >= todayStart ? 0 : 1e14;
        const distBonus = isExactDist ? -1e13 : 0;
        const score = evTime + upcomingPenalty + distBonus;
        const prev = bestArtistScore.get(ev.artist.id);
        if (prev === undefined || score < prev) {
          bestArtistScore.set(ev.artist.id, score);
        }
      }

      for (const [artistId, score] of bestArtistScore.entries()) {
        const artist = artistById.get(artistId);
        if (artist) {
          nearbyCards.push({
            score,
            card: {
              kind: "ARTIST",
              id: `artist-${artist.id}`,
              artist,
              badgeText: String(artist.eventCount),
            },
          });
        }
      }

      if (nearbyCards.length > 0) {
        nearbyCards.sort((a, b) => a.score - b.score);
        return {
          mode: "nearby",
          cards: nearbyCards.map((entry) => entry.card),
        };
      }
    }

    // TIER 3 — Happening Today (Asia/Bangkok)
    const todayCards: UnifiedCard[] = [];
    const seenTodayArtists = new Set<string>();

    for (const ev of specialEvents) {
      const s = new Date(ev.startDate).getTime();
      const e = new Date(ev.endDate).getTime();
      if (s < todayEnd && e >= todayStart) {
        const days = getEventDurationDays(ev.startDate, ev.endDate);
        todayCards.push({
          kind: "SPECIAL_EVENT",
          id: `event-${ev.id}`,
          event: ev,
          badgeText: `${days} วัน`,
        });
      }
    }

    for (const ev of catalogEvents) {
      const t = new Date(ev.eventDate).getTime();
      if (t >= todayStart && t < todayEnd && !seenTodayArtists.has(ev.artist.id)) {
        seenTodayArtists.add(ev.artist.id);
        const artist = artistById.get(ev.artist.id);
        if (artist) {
          todayCards.push({
            kind: "ARTIST",
            id: `artist-${artist.id}`,
            artist,
            badgeText: String(artist.eventCount),
          });
        }
      }
    }

    if (todayCards.length > 0) {
      return { mode: "today", cards: todayCards };
    }

    // SAFETY FALLBACK — Soonest Upcoming
    const upcomingCards: UnifiedCard[] = [];
    const seenUpcomingArtists = new Set<string>();

    for (const ev of specialEvents.slice(0, 3)) {
      const days = getEventDurationDays(ev.startDate, ev.endDate);
      upcomingCards.push({
        kind: "SPECIAL_EVENT",
        id: `event-${ev.id}`,
        event: ev,
        badgeText: `${days} วัน`,
      });
    }

    for (const ev of catalogEvents) {
      if (new Date(ev.eventDate).getTime() >= todayStart) {
        if (!seenUpcomingArtists.has(ev.artist.id)) {
          seenUpcomingArtists.add(ev.artist.id);
          const artist = artistById.get(ev.artist.id);
          if (artist) {
            upcomingCards.push({
              kind: "ARTIST",
              id: `artist-${artist.id}`,
              artist,
              badgeText: String(artist.eventCount),
            });
          }
        }
      }
    }

    if (upcomingCards.length === 0) {
      for (const artist of artists) {
        upcomingCards.push({
          kind: "ARTIST",
          id: `artist-${artist.id}`,
          artist,
          badgeText: String(artist.eventCount),
        });
      }
    }

    return { mode: "upcoming", cards: upcomingCards };
  }, [artists, catalogEvents, specialEvents, cardFavorites, activeProvince, userLocation]);

  if (cards.length === 0) return null;

  const meta = MODE_META[mode];
  const ModeIcon = meta.icon;

  return (
    <section
      aria-label="TOP CARD FAVORITE"
      className="relative z-20 space-y-1.5"
    >
      {/* Minimal Context Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
              meta.pillClass
            )}
          >
            <ModeIcon className="h-3 w-3" />
            {meta.label}
          </span>
        </div>

        {selectedArtistName ? (
          <button
            type="button"
            onClick={() => onSelectArtist("")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/12 bg-[#18181F] px-2.5 py-0.5 text-[11px] font-bold text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-3 w-3" />
            ทั้งหมด
          </button>
        ) : null}
      </div>

      {/* Horizontal Swipe + Desktop Mouse Drag-to-Scroll Strip */}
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
            "no-scrollbar flex snap-x snap-mandatory items-center gap-2.5 overflow-x-auto px-2 py-1",
            dragClassName
          )}
        >
          {cards.map((card) => {
            if (card.kind === "ARTIST") {
              const isActive =
                selectedArtistName.toLowerCase() ===
                card.artist.name.toLowerCase();
              return (
                <PortraitCardFrame
                  key={card.id}
                  title={card.artist.name}
                  coverImageUrl={card.artist.coverImageUrl}
                  badgeText={card.badgeText}
                  size="lg"
                  isActive={isActive}
                  showHeart
                  isFavorited={isFavorited("ARTIST", card.artist.id)}
                  onToggleFavorite={() =>
                    onToggleFavorite("ARTIST", card.artist.id)
                  }
                  onClick={() =>
                    onSelectArtist(isActive ? "" : card.artist.name)
                  }
                  ariaLabel={`${card.artist.name} (${card.artist.eventCount} งาน)`}
                />
              );
            }

            return (
              <PortraitCardFrame
                key={card.id}
                title={card.event.title}
                coverImageUrl={card.event.coverImageUrl}
                badgeText={card.badgeText}
                subtitleTag="EVENT"
                size="lg"
                showHeart
                isFavorited={isFavorited("SPECIAL_EVENT", card.event.id)}
                onToggleFavorite={() =>
                  onToggleFavorite("SPECIAL_EVENT", card.event.id)
                }
                onClick={() => onOpenEvent(card.event)}
                ariaLabel={`Event: ${card.event.title}`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
