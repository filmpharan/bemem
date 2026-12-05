"use client";

import { useEffect } from "react";
import { Calendar, Heart, MapPin, Music2, Sparkles, X } from "lucide-react";
import { getPosterGradient } from "@/components/events/PortraitCardFrame";
import { ClayButton } from "@/components/ui/ClayButton";
import {
  getEventDurationDays,
  parseLineupList,
  type SpecialEventDTO,
} from "@/lib/special-events-query";
import { cn } from "@/lib/utils";

export interface EventDetailModalProps {
  event: SpecialEventDTO | null;
  isFavorited: boolean;
  onToggleFavorite: () => void;
  onClose: () => void;
}

function formatThaiDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(date);
}

export function EventDetailModal({
  event,
  isFavorited,
  onToggleFavorite,
  onClose,
}: EventDetailModalProps) {
  useEffect(() => {
    if (!event) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  const durationDays = getEventDurationDays(event.startDate, event.endDate);
  const lineup = parseLineupList(event.lineup);
  const startLabel = formatThaiDate(event.startDate);
  const endLabel = formatThaiDate(event.endDate);
  const dateRangeLabel =
    startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-md sm:items-center sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[1.75rem] border border-white/12 bg-[#141418] p-5 shadow-2xl sm:p-6"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างรายละเอียด"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/60 text-zinc-200 backdrop-blur-xs transition-colors hover:bg-black/85 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Cover Banner (Uploaded cover or Gradient Poster Hero) */}
        {event.coverImageUrl ? (
          <div className="mb-4 overflow-hidden rounded-2xl border border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.coverImageUrl}
              alt={event.title}
              className="h-48 w-full object-cover"
            />
          </div>
        ) : (
          <div
            style={{ background: getPosterGradient(event.title) }}
            className="mb-4 flex h-32 items-end rounded-2xl p-4"
          >
            <span className="text-xs font-extrabold tracking-widest text-white/80 uppercase">
              BEMEM • LIVE EVENT
            </span>
          </div>
        )}

        {/* Badges */}
        <div className="flex flex-wrap items-center gap-2 pr-10">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5F1F]/20 px-3 py-1 text-xs font-extrabold text-[#FF8C5A]">
            <Sparkles className="h-3.5 w-3.5 text-[#FF5F1F]" />
            EVENT • {durationDays} วัน
          </span>
          {lineup.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-zinc-300">
              <Music2 className="h-3.5 w-3.5 text-violet-400" />
              {lineup.length} ศิลปิน/วง
            </span>
          ) : null}
        </div>

        <h2 className="mt-3 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
          {event.title}
        </h2>

        {/* Date & Venue Info */}
        <div className="mt-3 space-y-2 rounded-2xl border border-white/8 bg-[#0E0E12] p-3.5 text-xs text-zinc-300">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Calendar className="h-4 w-4 shrink-0 text-[#FF5F1F]" />
            <span>{dateRangeLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-cyan-400" />
            <span>
              {event.venueName}
              {event.district ? ` • ${event.district}` : ""} •{" "}
              <strong className="text-white">{event.province}</strong>
            </span>
          </div>
          {event.lat !== null && event.lng !== null ? (
            <p className="pl-6 text-[11px] text-zinc-500">
              พิกัดแผนที่: {event.lat.toFixed(4)}, {event.lng.toFixed(4)}
            </p>
          ) : null}
        </div>

        {/* Description */}
        {event.description ? (
          <p className="mt-3.5 text-sm leading-relaxed text-zinc-400">
            {event.description}
          </p>
        ) : null}

        {/* Day-by-Day Structured Lineup (preferred) or Flat Lineup Pills */}
        {event.dailyLineup.length > 0 ? (
          <div className="mt-4 space-y-2.5">
            <h3 className="text-xs font-bold tracking-wider text-zinc-500 uppercase">
              ไลน์อัปแยกตามวันแสดง
            </h3>
            <div className="space-y-2">
              {event.dailyLineup.map((day, idx) => (
                <div
                  key={`${day.date}-${day.label}-${idx}`}
                  className="rounded-2xl border border-white/8 bg-[#0E0E12] p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#FF8C5A]">
                      {day.label || `Day ${idx + 1}`}
                    </span>
                    {day.date ? (
                      <span className="text-[11px] font-semibold text-zinc-400">
                        {formatThaiDate(day.date)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {day.bands.map((band) => (
                      <span
                        key={band}
                        className="rounded-full border border-white/10 bg-[#1C1C24] px-2.5 py-1 text-xs font-semibold text-zinc-100"
                      >
                        {band}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : lineup.length > 0 ? (
          <div className="mt-4 space-y-2">
            <h3 className="text-xs font-bold tracking-wider text-zinc-500 uppercase">
              ไลน์อัปศิลปิน / วงดนตรี
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {lineup.map((band) => (
                <span
                  key={band}
                  className="rounded-full border border-white/10 bg-[#1C1C24] px-3 py-1 text-xs font-semibold text-zinc-100"
                >
                  {band}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {/* Actions */}
        <div className="mt-5 flex items-center gap-2.5">
          <ClayButton
            variant={isFavorited ? "neutral" : "lime"}
            size="md"
            onClick={onToggleFavorite}
            className={cn(
              "flex-1",
              isFavorited &&
                "border-rose-500/40 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
            )}
          >
            <Heart
              className="h-4 w-4"
              fill={isFavorited ? "currentColor" : "none"}
            />
            {isFavorited ? "อยู่ในรายการโปรดแล้ว" : "เพิ่มลงรายการโปรด"}
          </ClayButton>

          <ClayButton variant="neutral" size="md" onClick={onClose}>
            ปิด
          </ClayButton>
        </div>
      </div>
    </div>
  );
}
