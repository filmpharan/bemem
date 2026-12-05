"use client";

import { Calendar, Heart, MapPin, Sparkles } from "lucide-react";
import { getPosterGradient } from "@/components/events/PortraitCardFrame";
import { useDragScroll } from "@/hooks/useDragScroll";
import {
  getEventDurationDays,
  parseLineupList,
  type SpecialEventDTO,
} from "@/lib/special-events-query";
import { cn } from "@/lib/utils";

export interface EventStripProps {
  events: SpecialEventDTO[];
  isFavorited: (eventId: string) => boolean;
  onToggleFavorite: (eventId: string) => void;
  onOpenEvent: (event: SpecialEventDTO) => void;
}

function formatCompactDateRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return "";
  const fmt = new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Bangkok",
  });
  const s = fmt.format(start);
  const e = Number.isNaN(end.getTime()) ? s : fmt.format(end);
  return s === e ? s : `${s} – ${e}`;
}

export function EventStrip({
  events,
  isFavorited,
  onToggleFavorite,
  onOpenEvent,
}: EventStripProps) {
  const { ref, dragClassName, handlers } = useDragScroll<HTMLDivElement>();

  return (
    <section aria-label="Event" className="space-y-2.5">
      {/* Clean Borderless Section Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FF5F1F]/18 text-[#FF5F1F]">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-base font-extrabold tracking-tight text-white">
            Event
          </h2>
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-zinc-400">
            {events.length}
          </span>
        </div>
        <span className="text-[11px] font-medium text-zinc-500">
          เทศกาล &amp; งานหลายวง
        </span>
      </div>

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-center text-xs text-zinc-500">
          ยังไม่มีรายการ Event ในระบบ
        </div>
      ) : (
        <div className="relative -mx-1">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-[#09090B] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#09090B] to-transparent"
          />

          <div
            ref={ref}
            {...handlers}
            className={cn(
              "no-scrollbar flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-2 py-1",
              dragClassName
            )}
          >
            {events.map((ev) => {
              const days = getEventDurationDays(ev.startDate, ev.endDate);
              const bands = parseLineupList(ev.lineup);
              const hasCover = Boolean(ev.coverImageUrl);
              const fav = isFavorited(ev.id);
              const dateRange = formatCompactDateRange(ev.startDate, ev.endDate);
              const lineupPreview =
                bands.length > 0
                  ? `${bands.slice(0, 2).join(" • ")}${bands.length > 2 ? ` +${bands.length - 2}` : ""}`
                  : "";

              return (
                <div
                  key={ev.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenEvent(ev)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenEvent(ev);
                    }
                  }}
                  aria-label={`${ev.title} (${days} วัน)`}
                  className="group relative flex h-[212px] w-[164px] shrink-0 snap-start select-none cursor-pointer flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#141418] text-left shadow-[0_10px_28px_rgba(0,0,0,0.38)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-white/25 active:scale-[0.98] sm:h-[240px] sm:w-[186px]"
                >
                  {/* Background: Cover Image or Copyright-Safe Gradient Poster */}
                  {hasCover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ev.coverImageUrl!}
                      alt={ev.title}
                      loading="lazy"
                      draggable={false}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div
                      style={{ background: getPosterGradient(ev.title) }}
                      className="pointer-events-none absolute inset-0"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 180 240"
                        className="h-full w-full opacity-20 mix-blend-overlay"
                      >
                        <circle cx="145" cy="48" r="56" fill="none" stroke="white" strokeWidth="1.5" />
                        <circle cx="145" cy="48" r="34" fill="none" stroke="white" strokeWidth="1" />
                        <path d="M12 135 Q 55 100, 96 135 T 174 135" fill="none" stroke="white" strokeWidth="2.2" />
                      </svg>
                    </div>
                  )}

                  {/* Smooth Bottom Scrim for High-Contrast Editorial Text */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15"
                  />

                  {/* Top Row: Heart Toggle + Duration/Band Badge */}
                  <div className="relative z-10 flex items-center justify-between p-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(ev.id);
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      aria-label={
                        fav
                          ? `นำ ${ev.title} ออกจากรายการโปรด`
                          : `เพิ่ม ${ev.title} ในรายการโปรด`
                      }
                      aria-pressed={fav}
                      className={cn(
                        "flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-all duration-200 ease-out active:scale-90",
                        fav
                          ? "bg-rose-500 text-white shadow-sm"
                          : "bg-black/45 text-white/90 backdrop-blur-xs hover:bg-black/70 hover:text-rose-400"
                      )}
                    >
                      <Heart
                        className="h-3.5 w-3.5"
                        fill={fav ? "currentColor" : "none"}
                        strokeWidth={2.3}
                      />
                    </button>

                    <span className="rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-extrabold text-white ring-1 ring-white/15 backdrop-blur-xs">
                      {days > 1 ? `${days} วัน` : "1 วัน"}
                      {bands.length > 0 ? ` • ${bands.length} วง` : ""}
                    </span>
                  </div>

                  {/* Bottom Content: Title, Date Range, Province, Lineup Preview */}
                  <div className="relative z-10 mt-auto space-y-1.5 p-3">
                    <h3 className="line-clamp-2 text-sm font-extrabold leading-snug tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] sm:text-[15px]">
                      {ev.title}
                    </h3>

                    <div className="space-y-0.5 text-[11px] font-medium text-white/85">
                      {dateRange ? (
                        <p className="flex items-center gap-1 truncate">
                          <Calendar className="h-3 w-3 shrink-0 text-[#FFB347]" />
                          <span className="truncate">{dateRange}</span>
                        </p>
                      ) : null}
                      <p className="flex items-center gap-1 truncate text-white/75">
                        <MapPin className="h-3 w-3 shrink-0 text-cyan-300" />
                        <span className="truncate">{ev.province}</span>
                      </p>
                    </div>

                    {lineupPreview ? (
                      <p className="truncate rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-xs">
                        {lineupPreview}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
