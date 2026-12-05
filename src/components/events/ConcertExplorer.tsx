"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Flame,
  LocateFixed,
  RotateCcw,
  X,
} from "lucide-react";
import { AfterShowReviewCard } from "@/components/events/AfterShowReviewCard";
import type { ArtistCoverCardItem } from "@/components/events/ArtistCoverStrip";
import { EventDetailModal } from "@/components/events/EventDetailModal";
import { EventStrip } from "@/components/events/EventStrip";
import { SingerBandStrip } from "@/components/events/SingerBandStrip";
import { TopCardFavoriteStrip } from "@/components/events/TopCardFavoriteStrip";
import {
  ThailandMap,
  type ActiveUserLocation,
} from "@/components/map/ThailandMap";
import { CardMenuPlaceholder } from "@/components/ui/CardMenuPlaceholder";
import { useCardFavorites } from "@/hooks/useCardFavorites";
import type {
  ConcertEventDTO,
  EventTimeframe,
  FilteredEventsResponse,
} from "@/lib/events-query";
import {
  NIGHTLIFE_HOTSPOTS,
  type NightlifeHotspot,
} from "@/lib/geo-locate";
import type { SpecialEventDTO } from "@/lib/special-events-query";
import { cn } from "@/lib/utils";

export interface ConcertExplorerProps {
  initialData: FilteredEventsResponse;
  catalogEvents: ConcertEventDTO[];
  specialEvents: SpecialEventDTO[];
  initialFilters?: {
    province?: string;
    district?: string;
    q?: string;
    timeframe?: EventTimeframe;
  };
}

const TIMEFRAME_OPTIONS: { value: EventTimeframe; label: string }[] = [
  { value: "all", label: "ทั้งหมด" },
  { value: "today", label: "คืนนี้" },
  { value: "tomorrow", label: "พรุ่งนี้" },
  { value: "week", label: "7 วันนี้" },
];

export function ConcertExplorer({
  initialData,
  catalogEvents,
  specialEvents,
  initialFilters,
}: ConcertExplorerProps) {
  const artistCards = useMemo<ArtistCoverCardItem[]>(() => {
    const map = new Map<string, ArtistCoverCardItem>();
    for (const ev of catalogEvents) {
      const existing = map.get(ev.artist.id);
      if (existing) {
        existing.eventCount += 1;
      } else {
        map.set(ev.artist.id, {
          id: ev.artist.id,
          name: ev.artist.name,
          coverImageUrl: ev.artist.coverImageUrl,
          eventCount: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.eventCount !== a.eventCount) return b.eventCount - a.eventCount;
      return a.name.localeCompare(b.name, "th");
    });
  }, [catalogEvents]);

  const availableArtists = useMemo(() => {
    return artistCards
      .map((a) => a.name)
      .sort((a, b) => a.localeCompare(b, "th"));
  }, [artistCards]);

  const initialMatchedArtist = useMemo(() => {
    const q = initialFilters?.q?.trim().toLowerCase();
    if (!q) return "";
    const exact = availableArtists.find((a) => a.toLowerCase() === q);
    return exact ?? "";
  }, [availableArtists, initialFilters?.q]);

  const [data, setData] = useState<FilteredEventsResponse>(initialData);
  const [province, setProvince] = useState<string>(
    initialFilters?.province ?? ""
  );
  const [district, setDistrict] = useState<string>(
    initialFilters?.district ?? ""
  );
  const [queryText, setQueryText] = useState<string>(initialFilters?.q ?? "");
  const [timeframe, setTimeframe] = useState<EventTimeframe>(
    initialFilters?.timeframe ?? "all"
  );
  const [selectedTourArtist, setSelectedTourArtist] = useState<string>(
    initialMatchedArtist
  );
  const [selectedVenueName, setSelectedVenueName] = useState<string>("");

  // Active SpecialEvent modal state
  const [activeSpecialEvent, setActiveSpecialEvent] =
    useState<SpecialEventDTO | null>(null);

  // Card Favorites (DB for logged-in users, localStorage for guests)
  const {
    items: cardFavorites,
    isFavorited,
    toggleFavorite,
  } = useCardFavorites();

  // Collapsed by default so the screen stays super clean
  const [showHotspots, setShowHotspots] = useState(false);

  // Near Me GPS & Nightlife Hotspots state
  const [userLocation, setUserLocation] = useState<ActiveUserLocation | null>(
    null
  );
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();

    async function loadFilteredEvents() {
      try {
        const params = new URLSearchParams();
        if (province) params.set("province", province);
        if (district) params.set("district", district);
        if (queryText) params.set("q", queryText);
        if (timeframe !== "all") params.set("timeframe", timeframe);

        const queryString = params.toString();
        const url = queryString ? `/api/events?${queryString}` : "/api/events";

        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;

        const json = (await res.json()) as FilteredEventsResponse;
        setData(json);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }

    loadFilteredEvents();
    return () => controller.abort();
  }, [province, district, queryText, timeframe]);

  const handleProvinceChange = (nextProvince: string) => {
    setProvince(nextProvince);
    setDistrict("");
    setSelectedVenueName("");
  };

  const handleSelectTourArtist = (artistName: string) => {
    setSelectedTourArtist(artistName);
    setSelectedVenueName("");
    if (artistName) {
      setProvince("");
      setDistrict("");
      setQueryText(artistName);
    } else if (
      queryText.trim().toLowerCase() === selectedTourArtist.toLowerCase()
    ) {
      setQueryText("");
    }
  };

  const handleRequestGps = useCallback(() => {
    setLocationError(null);

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setLocationError(
        "เบราว์เซอร์มือถือต้องเปิดผ่าน HTTPS จึงจะใช้ GPS ได้ ลองกดเลือก 'ย่านฮิต ▾' ด้านบนแทนได้เลยครับ"
      );
      return;
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError("เบราว์เซอร์ไม่รองรับ GPS ลองเลือกย่านฮิตแทนได้เลย");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude, latitude } = pos.coords;
        setIsLocating(false);
        setSelectedVenueName("");
        setDistrict("");
        setUserLocation({
          lng: longitude,
          lat: latitude,
          province: null,
          district: null,
        });
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError("ไม่ได้อนุญาต GPS ลองเลือกย่านฮิตด้านบนแทนได้ครับ");
        } else if (err.code === err.TIMEOUT) {
          setLocationError("จับพิกัด GPS ช้ากว่ากำหนด ลองกดอีกครั้ง");
        } else {
          setLocationError("ไม่สามารถระบุพิกัด GPS ได้ ลองเลือกย่านฮิตแทน");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, []);

  const handleLocationResolved = useCallback(
    (resolved: { province: string | null; district: string | null }) => {
      if (!resolved.province) {
        setLocationError("พิกัดอยู่นอกประเทศไทย ลองเลือกย่านฮิตเพื่อทดสอบ");
        setUserLocation(null);
        return;
      }

      setLocationError(null);
      setUserLocation((prev) =>
        prev
          ? {
              ...prev,
              province: resolved.province,
              district: resolved.district,
            }
          : prev
      );
      setProvince(resolved.province);
      setDistrict("");
      setSelectedVenueName("");
    },
    []
  );

  const handleSelectHotspot = (hotspot: NightlifeHotspot) => {
    setLocationError(null);
    setSelectedVenueName("");
    setDistrict("");
    setShowHotspots(false);
    setUserLocation({
      lng: hotspot.coords[0],
      lat: hotspot.coords[1],
      province: hotspot.province,
      district: hotspot.district,
      label: hotspot.fullLabel,
    });
    setProvince(hotspot.province);
  };

  const handleClearLocation = () => {
    setUserLocation(null);
    setLocationError(null);
  };

  const hasActiveFilters =
    Boolean(province) ||
    Boolean(district) ||
    Boolean(queryText.trim()) ||
    Boolean(selectedTourArtist) ||
    Boolean(selectedVenueName) ||
    Boolean(userLocation) ||
    timeframe !== "all";

  const resetAllFilters = () => {
    setProvince("");
    setDistrict("");
    setQueryText("");
    setTimeframe("all");
    setSelectedTourArtist("");
    setSelectedVenueName("");
    setUserLocation(null);
    setLocationError(null);
  };

  const activeRadarLabel = userLocation
    ? userLocation.label
      ? `${userLocation.label} (${userLocation.province ?? ""})`
      : `${userLocation.district ? `${userLocation.district}, ` : ""}${userLocation.province ?? ""}`
    : province
      ? `จังหวัด${province}`
      : "";

  const showRadarBanner = Boolean(
    (userLocation && userLocation.province) || province
  );

  return (
    <div className="space-y-4">
      {/* Zone [2]: FILTER & RADAR STRIP (z-30) */}
      <div className="relative z-30 space-y-2">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-1">
          {TIMEFRAME_OPTIONS.map((opt) => {
            const active = timeframe === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTimeframe(opt.value)}
                aria-pressed={active}
                className={cn(
                  "shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-all duration-150",
                  active
                    ? "clay-nav-active"
                    : "border border-white/10 bg-[#16161C] text-zinc-300 hover:border-white/25 hover:text-white"
                )}
              >
                {opt.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowHotspots((prev) => !prev)}
            aria-expanded={showHotspots}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-150",
              showHotspots || userLocation?.label
                ? "clay-nav-active"
                : "border border-white/10 bg-[#16161C] text-zinc-300 hover:border-white/25 hover:text-white"
            )}
          >
            <Flame className="h-3.5 w-3.5 text-[#FF5F1F]" />
            <span>
              {userLocation?.label
                ? userLocation.label.split(" ")[0]
                : "ย่านฮิต"}
            </span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-150",
                showHotspots && "rotate-180"
              )}
            />
          </button>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              ล้าง
            </button>
          ) : null}
        </div>

        {/* Overlay Layer (z-50) — Collapsible Hotspot Popover */}
        {showHotspots ? (
          <div className="clay-card relative z-50 flex flex-wrap items-center gap-2 rounded-2xl px-3.5 py-2.5 shadow-xl">
            <span className="text-xs font-semibold text-zinc-400">
              วาร์ปไปย่านฮิต:
            </span>
            {NIGHTLIFE_HOTSPOTS.map((spot) => {
              const active = userLocation?.label === spot.fullLabel;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => handleSelectHotspot(spot)}
                  className={cn(
                    "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "clay-nav-active"
                      : "border border-white/10 bg-[#1C1C24] text-zinc-300 hover:border-white/25 hover:text-white"
                  )}
                >
                  {spot.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Active Nightlife Radar Banner (Shown ONLY when Near Me, Hotspot, or Province is active) */}
        {showRadarBanner ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/12 px-4 py-2 text-xs text-cyan-200">
            <div className="flex items-center gap-2 font-semibold">
              <LocateFixed className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span>
                เรดาร์คืนนี้ •{" "}
                <strong className="text-white">{activeRadarLabel}</strong> (
                {data.events.length} งาน)
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                handleClearLocation();
                handleProvinceChange("");
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-white/20 hover:text-white"
            >
              <X className="h-3 w-3" />
              ปิด
            </button>
          </div>
        ) : null}
      </div>

      {/* Zone [3]: TOP CARD FAVORITE (3-Tier Smart Priority, z-20) */}
      <TopCardFavoriteStrip
        artists={artistCards}
        catalogEvents={catalogEvents}
        specialEvents={specialEvents}
        cardFavorites={cardFavorites}
        selectedArtistName={selectedTourArtist}
        onSelectArtist={handleSelectTourArtist}
        onOpenEvent={setActiveSpecialEvent}
        activeProvince={province}
        userLocation={userLocation}
        isFavorited={isFavorited}
        onToggleFavorite={toggleFavorite}
      />

      {/* Responsive Split Layout: Mobile Vertical Flow (< 1024px) & Desktop Split-Screen (>= 1024px) */}
      <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        {/* Zone [4]: MAP CENTER (Mobile: 56vh | Desktop: Sticky Left 7 cols) */}
        <div className="h-[56vh] min-h-[400px] max-h-[520px] lg:sticky lg:top-[120px] lg:col-span-7 lg:h-[calc(100vh-148px)] lg:max-h-none">
          <ThailandMap
            provinceCounts={data.provinceCounts}
            selectedProvince={province}
            onSelectProvince={handleProvinceChange}
            events={data.events}
            catalogEvents={catalogEvents}
            specialEvents={specialEvents}
            onOpenSpecialEvent={setActiveSpecialEvent}
            availableArtists={availableArtists}
            selectedTourArtist={selectedTourArtist}
            onSelectTourArtist={handleSelectTourArtist}
            selectedVenueName={selectedVenueName}
            onSelectVenue={setSelectedVenueName}
            userLocation={userLocation}
            isLocating={isLocating}
            locationError={locationError}
            onRequestGps={handleRequestGps}
            onClearLocation={handleClearLocation}
            onLocationResolved={handleLocationResolved}
          />
        </div>

        {/* Zones [5]–[9] Modular Card Slots (Mobile: Below Map | Desktop: Scrollable Right 5 cols) */}
        <div className="mt-5 space-y-4 lg:col-span-5 lg:mt-0">
          {/* Zone [5]: Event */}
          <EventStrip
            events={specialEvents}
            isFavorited={(id) => isFavorited("SPECIAL_EVENT", id)}
            onToggleFavorite={(id) => toggleFavorite("SPECIAL_EVENT", id)}
            onOpenEvent={setActiveSpecialEvent}
          />

          {/* Zone [6]: Singer and Band */}
          <SingerBandStrip
            artists={artistCards}
            selectedArtistName={selectedTourArtist}
            onSelectArtist={handleSelectTourArtist}
            isFavorited={(id) => isFavorited("ARTIST", id)}
            onToggleFavorite={(id) => toggleFavorite("ARTIST", id)}
          />

          {/* Zone [7]: CARD MENU #3 */}
          <CardMenuPlaceholder
            zoneNumber={7}
            title="CARD MENU 07"
            subtitle="พื้นที่วางฟีเจอร์ / เมนู (รอจัดองค์ประกอบ)"
          />

          {/* Zone [8]: CARD MENU #4 */}
          <CardMenuPlaceholder
            zoneNumber={8}
            title="CARD MENU 08"
            subtitle="พื้นที่วางฟีเจอร์ / เมนู (รอจัดองค์ประกอบ)"
          />

          {/* Zone [9]: After-Show Reviews (Lazy-Loaded Entry Card -> /reviews) */}
          <AfterShowReviewCard />
        </div>
      </div>

      {/* Overlay Layer (z-50): Event Detail Modal */}
      <EventDetailModal
        event={activeSpecialEvent}
        isFavorited={
          activeSpecialEvent
            ? isFavorited("SPECIAL_EVENT", activeSpecialEvent.id)
            : false
        }
        onToggleFavorite={() => {
          if (activeSpecialEvent) {
            toggleFavorite("SPECIAL_EVENT", activeSpecialEvent.id);
          }
        }}
        onClose={() => setActiveSpecialEvent(null)}
      />
    </div>
  );
}
