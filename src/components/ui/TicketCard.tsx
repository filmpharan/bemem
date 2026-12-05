"use client";

import { useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Image as ImageIcon,
  MapPin,
  Music2,
  Navigation,
  Share2,
} from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { PosterLightbox } from "@/components/ui/PosterLightbox";
import { buildGoogleMapsUrl } from "@/lib/maps-url";
import { cn } from "@/lib/utils";

export interface TicketCardProps {
  eventId?: string;
  artistName: string;
  eventDate: Date | string;
  timeText?: string | null;
  venueName: string;
  district: string;
  province: string;
  posterUrl?: string | null;
  notes?: string | null;
  proximityBadge?: {
    label: string;
    isExactDistrict?: boolean;
  } | null;
  onFavoriteToggled?: (favorited: boolean) => void;
  className?: string;
}

const thaiDateFormatter = new Intl.DateTimeFormat("th-TH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

export function TicketCard({
  eventId,
  artistName,
  eventDate,
  timeText,
  venueName,
  district,
  province,
  posterUrl,
  notes,
  proximityBadge,
  onFavoriteToggled,
  className,
}: TicketCardProps) {
  const [copied, setCopied] = useState(false);
  const [showPoster, setShowPoster] = useState(false);

  const dateObj =
    typeof eventDate === "string" ? new Date(eventDate) : eventDate;
  const formattedDate = thaiDateFormatter.format(dateObj);
  const mapsUrl = buildGoogleMapsUrl(venueName, district, province);

  const handleShare = async () => {
    const lines = [
      `🎵 ${artistName}`,
      `📅 ${formattedDate}${timeText ? ` • ${timeText}` : ""}`,
      `📍 ${venueName} (${district}, จ.${province})`,
      notes ? `📝 ${notes}` : null,
      `🗺️ นำทาง Google Maps: ${mapsUrl}`,
    ].filter(Boolean);

    const shareText = lines.join("\n");

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = shareText;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <article className={cn("ticket-card", className)}>
      <div className="ticket-card-inner flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
        {/* Top Row: Pass Label + Province Badge */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F9E4] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#4D7C0F]">
              <Music2 className="h-3.5 w-3.5" />
              CONCERT PASS
            </span>
            <div className="flex items-center gap-1.5">
              <span className="clay-inset-pill inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-[#1B2232]">
                <MapPin className="h-3.5 w-3.5 text-[#78BE0C]" />
                {province}
              </span>
              {eventId ? (
                <FavoriteButton
                  eventId={eventId}
                  size="sm"
                  onToggled={onFavoriteToggled}
                />
              ) : null}
            </div>
          </div>

          {/* Artist Name */}
          <div>
            {proximityBadge ? (
              <span
                className={cn(
                  "mb-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                  proximityBadge.isExactDistrict
                    ? "bg-[#E0F2FE] text-[#0369A1]"
                    : "bg-[#F2F9E4] text-[#4D7C0F]"
                )}
              >
                <MapPin className="h-3 w-3" />
                {proximityBadge.label}
              </span>
            ) : null}
            <h3 className="text-xl font-bold tracking-tight text-[#1B2232]">
              {artistName}
            </h3>
            {notes ? (
              <p className="mt-1 line-clamp-2 text-xs text-[#647087]">{notes}</p>
            ) : null}
          </div>
        </div>

        {/* Perforated Ticket Divider */}
        <div className="border-t-2 border-dashed border-[#E4E9F2]" />

        {/* Event Details */}
        <div className="space-y-2.5 text-sm text-[#3F495E]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#1B2232]">
              <Calendar className="h-4 w-4 text-[#78BE0C]" />
              {formattedDate}
            </span>
            {timeText ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1B2232]">
                <Clock className="h-4 w-4 text-[#78BE0C]" />
                {timeText}
              </span>
            ) : null}
          </div>

          <div className="rounded-2xl bg-[#F4F6FA] px-3.5 py-2.5">
            <p className="font-semibold text-[#1B2232]">{venueName}</p>
            <p className="mt-0.5 text-xs text-[#5E687D]">
              {district} • จังหวัด{province}
            </p>
          </div>
        </div>

        {/* Actions: Zero-cost Google Maps Universal Link + Poster + Share */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-2">
            <ClayButton
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="lime"
              size="md"
              className="flex-1"
            >
              <Navigation className="h-4 w-4 shrink-0" />
              เปิดนำทาง Google Maps
            </ClayButton>

            <ClayButton
              type="button"
              variant="neutral"
              size="md"
              onClick={handleShare}
              aria-label="แชร์ข้อมูลคอนเสิร์ต"
              className={cn("shrink-0 px-3.5", copied && "text-[#4D7C0F]")}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#65A30D]" />
                  <span className="text-xs font-semibold">คัดลอกแล้ว!</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span className="text-xs font-semibold">แชร์งาน</span>
                </>
              )}
            </ClayButton>
          </div>

          {posterUrl ? (
            <ClayButton
              type="button"
              variant="neutral"
              size="sm"
              onClick={() => setShowPoster(true)}
              className="w-full"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#65A30D]" />
              ดูโปสเตอร์
            </ClayButton>
          ) : null}
        </div>
      </div>

      {showPoster && posterUrl ? (
        <PosterLightbox
          posterUrl={posterUrl}
          title={artistName}
          subtitle={`${venueName} • จ.${province}`}
          onClose={() => setShowPoster(false)}
        />
      ) : null}
    </article>
  );
}
