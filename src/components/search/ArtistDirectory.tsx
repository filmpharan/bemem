"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  MapPin,
  Music2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { ClayCard } from "@/components/ui/ClayCard";
import { TicketCard } from "@/components/ui/TicketCard";
import { cn } from "@/lib/utils";

export interface ArtistEventItem {
  id: string;
  eventDate: string;
  timeText: string | null;
  posterUrl: string | null;
  notes: string | null;
  venueName: string;
  district: string;
  province: string;
}

export interface ArtistDirectoryItem {
  id: string;
  name: string;
  imageUrl: string | null;
  events: ArtistEventItem[];
}

export interface ArtistDirectoryProps {
  artists: ArtistDirectoryItem[];
}

export function ArtistDirectory({ artists }: ArtistDirectoryProps) {
  const [query, setQuery] = useState("");
  const [selectedArtistId, setSelectedArtistId] = useState<string>(
    artists[0]?.id ?? ""
  );

  const filteredArtists = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return artists;
    return artists.filter((artist) => {
      const matchesName = artist.name.toLowerCase().includes(trimmed);
      const matchesProvince = artist.events.some(
        (ev) =>
          ev.province.toLowerCase().includes(trimmed) ||
          ev.venueName.toLowerCase().includes(trimmed)
      );
      return matchesName || matchesProvince;
    });
  }, [artists, query]);

  const activeArtist = useMemo(() => {
    return (
      filteredArtists.find((a) => a.id === selectedArtistId) ??
      filteredArtists[0] ??
      null
    );
  }, [filteredArtists, selectedArtistId]);

  return (
    <div className="space-y-8">
      {/* Header & Search Card */}
      <ClayCard padding="lg" className="relative overflow-hidden">
        <span
          aria-hidden="true"
          className="clay-dot-lime pointer-events-none absolute right-6 top-6 h-3.5 w-3.5 rounded-full"
        />
        <span
          aria-hidden="true"
          className="clay-dot-lavender pointer-events-none absolute right-14 top-10 h-2.5 w-2.5 rounded-full"
        />

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F9E4] px-3.5 py-1 text-xs font-semibold text-[#4D7C0F]">
          <Sparkles className="h-3.5 w-3.5" />
          Artist Directory
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#1B2232]">
          ค้นหาศิลปินและตารางทัวร์
        </h1>
        <p className="mt-1.5 text-sm text-[#5A647A]">
          เลือกศิลปินเพื่อดูตารางคอนเสิร์ตทั้งหมด ({artists.length} ศิลปินในระบบ)
          พร้อมปุ่มเปิดนำทาง Google Maps และแชร์งาน
        </p>

        <div className="relative mt-5 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8396]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="พิมพ์ชื่อศิลปิน, จังหวัด หรือชื่อร้าน..."
            aria-label="ค้นหาศิลปิน"
            className="clay-inset-pill w-full py-3 pl-11 pr-10 text-sm text-[#1B2232] placeholder:text-[#8A94A8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="ล้างคำค้นหา"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[#7A8396] hover:bg-white hover:text-[#1B2232]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </ClayCard>

      {/* Artist Cards Grid */}
      {filteredArtists.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#1B2232]">
            รายชื่อศิลปิน ({filteredArtists.length})
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredArtists.map((artist) => {
              const isSelected = activeArtist?.id === artist.id;
              const provinces = Array.from(
                new Set(artist.events.map((e) => e.province))
              );

              return (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => setSelectedArtistId(artist.id)}
                  aria-pressed={isSelected}
                  className={cn(
                    "clay-card flex cursor-pointer flex-col justify-between gap-4 p-5 text-left transition-all duration-200 hover:-translate-y-1",
                    isSelected &&
                      "ring-3 ring-[#9EE617] ring-offset-2 ring-offset-[#F2F4F8]"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl",
                          isSelected
                            ? "clay-nav-active"
                            : "bg-[#F2F4F8] text-[#647087]"
                        )}
                      >
                        <Music2 className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#1B2232]">
                          {artist.name}
                        </h3>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#4D7C0F]">
                          <Calendar className="h-3.5 w-3.5" />
                          {artist.events.length} งานคอนเสิร์ต
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-bold",
                        isSelected
                          ? "bg-[#9EE617] text-[#162404]"
                          : "bg-[#F2F4F8] text-[#5A647A]"
                      )}
                    >
                      {isSelected ? "กำลังดู" : "ดูตาราง"}
                    </span>
                  </div>

                  {provinces.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {provinces.map((prov) => (
                        <span
                          key={prov}
                          className="clay-inset-pill inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#475569]"
                        >
                          <MapPin className="h-3 w-3 text-[#78BE0C]" />
                          {prov}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#7A8396]">
                      ยังไม่มีตารางงานในขณะนี้
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <ClayCard padding="lg" className="text-center">
          <p className="text-base font-bold text-[#1B2232]">
            ไม่พบศิลปินที่ตรงกับ &ldquo;{query}&rdquo;
          </p>
          <p className="mt-1 text-sm text-[#647087]">
            ลองค้นหาด้วยชื่อศิลปินอื่น หรือล้างคำค้นหาเพื่อดูศิลปินทั้งหมด
          </p>
        </ClayCard>
      )}

      {/* Selected Artist Upcoming Gigs */}
      {activeArtist ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#65A30D]">
                Artist Tour Dates
              </p>
              <h2 className="mt-0.5 text-2xl font-bold text-[#1B2232]">
                ตารางคอนเสิร์ตของ {activeArtist.name}{" "}
                <span className="text-[#65A30D]">
                  ({activeArtist.events.length} งาน)
                </span>
              </h2>
            </div>

            <Link
              href={`/?q=${encodeURIComponent(activeArtist.name)}`}
              className="clay-button px-4 py-2 text-xs sm:text-sm"
            >
              ดูบนแผนที่ประเทศไทย
              <ArrowUpRight className="h-4 w-4 text-[#65A30D]" />
            </Link>
          </div>

          {activeArtist.events.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {activeArtist.events.map((ev) => (
                <TicketCard
                  key={ev.id}
                  eventId={ev.id}
                  artistName={activeArtist.name}
                  eventDate={ev.eventDate}
                  timeText={ev.timeText}
                  venueName={ev.venueName}
                  district={ev.district}
                  province={ev.province}
                  posterUrl={ev.posterUrl}
                  notes={ev.notes}
                />
              ))}
            </div>
          ) : (
            <ClayCard padding="md" className="text-center text-sm text-[#647087]">
              ศิลปินนี้ยังไม่มีงานคอนเสิร์ตที่บันทึกไว้ในระบบ
            </ClayCard>
          )}
        </section>
      ) : null}
    </div>
  );
}
