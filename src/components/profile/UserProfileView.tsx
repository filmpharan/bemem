"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  Compass,
  Crown,
  Heart,
  Share2,
  Sparkles,
  Tag,
  Ticket,
} from "lucide-react";
import { ConcertAvatar } from "@/components/profile/ConcertAvatar";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";
import { TicketCard } from "@/components/ui/TicketCard";
import type { ConcertEventDTO } from "@/lib/events-query";
import { computeFanRank, type CardTheme } from "@/lib/fan-pass";
import type { PublicUserProfileData } from "@/lib/profile-query";
import { cn } from "@/lib/utils";

type WallTab = "upcoming" | "all";

function getBangkokStartOfTodayMs(): number {
  const now = new Date();
  const bangkokOffsetMs = 7 * 60 * 60 * 1000;
  const bkk = new Date(now.getTime() + bangkokOffsetMs);
  return (
    Date.UTC(
      bkk.getUTCFullYear(),
      bkk.getUTCMonth(),
      bkk.getUTCDate(),
      0,
      0,
      0
    ) - bangkokOffsetMs
  );
}

const THEME_STYLES: Record<
  CardTheme,
  {
    shell: string;
    lanyardSlot: string;
    stamp: string;
    title: string;
    handle: string;
    body: string;
    clubPill: string;
    anthemPill: string;
    biasMain: string;
    biasSub: string;
    vibePill: string;
    statBar: string;
    statValue: string;
    statLabel: string;
    eqBarColor: string;
  }
> = {
  "lime-arena": {
    shell:
      "bg-gradient-to-br from-[#FFFFFF] via-[#F7FDE8] to-[#E8F9C4] border border-white/90 shadow-[12px_16px_34px_rgba(142,184,84,0.24),inset_5px_5px_12px_rgba(255,255,255,0.96)]",
    lanyardSlot: "bg-[#DCE5D0] shadow-inner",
    stamp: "bg-[#9EE617] text-[#162404]",
    title: "text-[#1B2232]",
    handle: "text-[#5A647A]",
    body: "text-[#475569]",
    clubPill: "bg-white/90 text-[#3F6212] border border-[#D9F99D]",
    anthemPill: "bg-[#1B2232] text-white",
    biasMain: "bg-[#9EE617] text-[#162404] shadow-xs",
    biasSub: "bg-white/90 text-[#1B2232] border border-[#E2E8F0]",
    vibePill: "bg-white/80 text-[#3F495E]",
    statBar: "bg-white/80 border border-white",
    statValue: "text-[#1B2232]",
    statLabel: "text-[#647087]",
    eqBarColor: "bg-[#A3E635]",
  },
  "rock-stage": {
    shell:
      "bg-gradient-to-br from-[#18181B] via-[#1F2430] to-[#3B0F1A] border border-white/15 shadow-[12px_18px_36px_rgba(15,23,42,0.44),inset_2px_2px_10px_rgba(255,255,255,0.08)]",
    lanyardSlot: "bg-[#09090B] border border-white/15",
    stamp: "bg-[#EF4444] text-white",
    title: "text-white",
    handle: "text-[#A1A1AA]",
    body: "text-[#D4D4D8]",
    clubPill: "bg-white/10 text-[#FCA5A5] border border-white/15",
    anthemPill: "bg-[#EF4444]/20 text-[#FECACA] border border-[#EF4444]/40",
    biasMain: "bg-[#EF4444] text-white shadow-xs",
    biasSub: "bg-white/12 text-white border border-white/15",
    vibePill: "bg-white/10 text-[#E4E4E7]",
    statBar: "bg-white/8 border border-white/12",
    statValue: "text-white",
    statLabel: "text-[#A1A1AA]",
    eqBarColor: "bg-[#FB7185]",
  },
  "tpop-candy": {
    shell:
      "bg-gradient-to-br from-[#FFF1F7] via-[#F5ECFF] to-[#E9D5FF] border border-white/90 shadow-[12px_16px_34px_rgba(192,132,252,0.24),inset_5px_5px_12px_rgba(255,255,255,0.95)]",
    lanyardSlot: "bg-[#E9D5FF] shadow-inner",
    stamp: "bg-gradient-to-r from-[#EC4899] to-[#A855F7] text-white",
    title: "text-[#2E1065]",
    handle: "text-[#7E22CE]",
    body: "text-[#581C87]",
    clubPill: "bg-white/90 text-[#9D174D] border border-[#FBCFE8]",
    anthemPill: "bg-[#4C1D95] text-white",
    biasMain: "bg-gradient-to-r from-[#F472B6] to-[#A855F7] text-white shadow-xs",
    biasSub: "bg-white/90 text-[#4C1D95] border border-[#F3E8FF]",
    vibePill: "bg-white/80 text-[#6B21A8]",
    statBar: "bg-white/80 border border-white",
    statValue: "text-[#2E1065]",
    statLabel: "text-[#7E22CE]",
    eqBarColor: "bg-[#F472B6]",
  },
  "indie-sunset": {
    shell:
      "bg-gradient-to-br from-[#FFFBF5] via-[#FFEDD5] to-[#FED7AA] border border-white/90 shadow-[12px_16px_34px_rgba(251,146,60,0.24),inset_5px_5px_12px_rgba(255,255,255,0.95)]",
    lanyardSlot: "bg-[#FDBA74]/55 shadow-inner",
    stamp: "bg-[#F97316] text-white",
    title: "text-[#431407]",
    handle: "text-[#9A3412]",
    body: "text-[#7C2D12]",
    clubPill: "bg-white/90 text-[#C2410C] border border-[#FED7AA]",
    anthemPill: "bg-[#431407] text-[#FFEDD5]",
    biasMain: "bg-[#F97316] text-white shadow-xs",
    biasSub: "bg-white/90 text-[#7C2D12] border border-[#FFEDD5]",
    vibePill: "bg-white/80 text-[#9A3412]",
    statBar: "bg-white/80 border border-white",
    statValue: "text-[#431407]",
    statLabel: "text-[#9A3412]",
    eqBarColor: "bg-[#FB923C]",
  },
};

export interface UserProfileViewProps {
  initialData: PublicUserProfileData;
  isOwner: boolean;
}

export function UserProfileView({
  initialData,
  isOwner,
}: UserProfileViewProps) {
  const { profile } = initialData;
  const [favorites, setFavorites] = useState<ConcertEventDTO[]>(
    initialData.favorites
  );
  const [activeTab, setActiveTab] = useState<WallTab>(
    initialData.stats.upcomingCount > 0 ? "upcoming" : "all"
  );
  const [copiedLink, setCopiedLink] = useState(false);

  const startOfTodayMs = useMemo(() => getBangkokStartOfTodayMs(), []);

  const upcomingEvents = useMemo(
    () =>
      favorites.filter(
        (ev) => new Date(ev.eventDate).getTime() >= startOfTodayMs
      ),
    [favorites, startOfTodayMs]
  );

  const stats = useMemo(() => {
    const provinceSet = new Set<string>();
    for (const ev of favorites) {
      if (ev.venue.province) provinceSet.add(ev.venue.province);
    }
    return {
      totalFavorites: favorites.length,
      upcomingCount: upcomingEvents.length,
      uniqueProvinces: provinceSet.size,
      fanRank: computeFanRank(favorites.length),
    };
  }, [favorites, upcomingEvents]);

  const theme = THEME_STYLES[profile.cardTheme] ?? THEME_STYLES["lime-arena"];
  const displayedEvents = activeTab === "upcoming" ? upcomingEvents : favorites;

  const handleShareProfile = async () => {
    const url = window.location.href;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleOwnerUnfavorite = (eventId: string, favorited: boolean) => {
    if (isOwner && !favorited) {
      setFavorites((prev) => prev.filter((ev) => ev.id !== eventId));
    }
  };

  return (
    <div className="space-y-6">
      {/* BACKSTAGE VIP FAN PASS HERO CARD */}
      <section
        aria-label="บัตรติ่งประจำตัว VIP Fan Pass"
        className={cn(
          "relative overflow-hidden rounded-[2rem] p-5 transition-all duration-300 sm:p-7",
          theme.shell
        )}
      >
        {/* Top Center Lanyard Punch Hole + VIP Stamp */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-extrabold tracking-widest uppercase",
              theme.stamp
            )}
          >
            <Sparkles className="h-3 w-3" />
            VIP FAN PASS
          </span>

          <div
            aria-hidden="true"
            className={cn("h-3.5 w-16 rounded-full", theme.lanyardSlot)}
          />

          <span className={cn("text-[11px] font-bold opacity-80", theme.handle)}>
            Lv.{stats.fanRank.level}
          </span>
        </div>

        {/* Main Identity Row: Claymorphism Avatar Left + Info Right */}
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          {/* Claymorphism Badge Avatar */}
          <div className="flex shrink-0 items-center justify-center rounded-[1.75rem] bg-white/55 p-3 shadow-md backdrop-blur-xs">
            <ConcertAvatar
              displayName={profile.displayName}
              avatarColor={profile.avatarColor}
              size={96}
            />
          </div>

          {/* Right Identity Details */}
          <div className="w-full min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className={cn("text-2xl font-bold sm:text-3xl", theme.title)}>
                  {profile.displayName}
                </h1>
                {profile.clubName ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold",
                      theme.clubPill
                    )}
                  >
                    <Tag className="h-3 w-3" />
                    สังกัด: {profile.clubName}
                  </span>
                ) : null}
              </div>
              <p className={cn("mt-0.5 text-xs font-semibold", theme.handle)}>
                @{profile.username}
              </p>
            </div>

            {profile.bio ? (
              <p className={cn("text-xs leading-relaxed sm:text-sm", theme.body)}>
                {profile.bio}
              </p>
            ) : null}

            {/* Concert Anthem Mini-Pill with animated equalizer bars */}
            {profile.anthemSong ? (
              <div className="flex justify-center sm:justify-start">
                <div
                  className={cn(
                    "inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold",
                    theme.anthemPill
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-3 items-end gap-[2px]"
                  >
                    <span
                      className={cn(
                        "eq-bar h-3 w-[3px] rounded-full",
                        theme.eqBarColor
                      )}
                      style={{ animationDelay: "0s" }}
                    />
                    <span
                      className={cn(
                        "eq-bar h-3 w-[3px] rounded-full",
                        theme.eqBarColor
                      )}
                      style={{ animationDelay: "0.2s" }}
                    />
                    <span
                      className={cn(
                        "eq-bar h-3 w-[3px] rounded-full",
                        theme.eqBarColor
                      )}
                      style={{ animationDelay: "0.4s" }}
                    />
                  </span>
                  <span className="truncate">♪ {profile.anthemSong}</span>
                </div>
              </div>
            ) : null}

            {/* Main Bias Artists Row */}
            {profile.favoriteArtists.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 sm:justify-start">
                {profile.favoriteArtists.map((artist, idx) => (
                  <span
                    key={artist}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold",
                      idx === 0 ? theme.biasMain : theme.biasSub
                    )}
                  >
                    {idx === 0 ? <Crown className="h-3.5 w-3.5" /> : null}
                    {artist}
                  </span>
                ))}
              </div>
            ) : null}

            {/* Concert Persona & Genre Pills */}
            {profile.concertVibes.length > 0 ? (
              <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                {profile.concertVibes.map((vibe) => (
                  <span
                    key={vibe}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      theme.vibePill
                    )}
                  >
                    {vibe}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* COMPACT 3-COLUMN HORIZONTAL GAMIFIED STAT STRIP */}
        <div
          className={cn(
            "mt-5 grid grid-cols-3 divide-x divide-black/10 rounded-2xl px-2 py-3 text-center backdrop-blur-xs",
            theme.statBar
          )}
        >
          <div className="px-1">
            <p className={cn("text-lg font-extrabold sm:text-xl", theme.statValue)}>
              {stats.totalFavorites}
            </p>
            <p className={cn("text-[10px] font-semibold sm:text-xs", theme.statLabel)}>
              งานที่ปักหมุด
            </p>
          </div>
          <div className="px-1">
            <p className={cn("text-lg font-extrabold sm:text-xl", theme.statValue)}>
              {stats.uniqueProvinces}
            </p>
            <p className={cn("text-[10px] font-semibold sm:text-xs", theme.statLabel)}>
              จังหวัดที่ไป
            </p>
          </div>
          <div className="px-1">
            <p className={cn("truncate text-sm font-extrabold sm:text-base", theme.statValue)}>
              Lv.{stats.fanRank.level}
            </p>
            <p className={cn("truncate text-[10px] font-semibold sm:text-xs", theme.statLabel)}>
              {stats.fanRank.title}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <ClayButton
            variant="lime"
            size="md"
            onClick={handleShareProfile}
            className="flex-1 sm:flex-none"
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4" />
                คัดลอกลิงก์บัตรติ่งแล้ว!
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                แชร์บัตรติ่ง
              </>
            )}
          </ClayButton>
        </div>
      </section>

      {/* CONCERT PASS WALL */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-xl font-bold text-[#1B2232]">
              ตารางงานที่อยากไป
            </h2>
            <span className="rounded-full bg-[#ECFCCB] px-2.5 py-0.5 text-xs font-bold text-[#3F6212]">
              {displayedEvents.length} งาน
            </span>
          </div>

          <div
            role="tablist"
            className="clay-inset-pill inline-flex gap-1 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "upcoming"}
              onClick={() => setActiveTab("upcoming")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                activeTab === "upcoming"
                  ? "clay-nav-active"
                  : "text-[#5A647A] hover:text-[#1B2232]"
              )}
            >
              <Calendar className="h-3.5 w-3.5" />
              กำลังจะมาถึง ({stats.upcomingCount})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "all"}
              onClick={() => setActiveTab("all")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                activeTab === "all"
                  ? "clay-nav-active"
                  : "text-[#5A647A] hover:text-[#1B2232]"
              )}
            >
              <Ticket className="h-3.5 w-3.5" />
              ทั้งหมด ({stats.totalFavorites})
            </button>
          </div>
        </div>

        {displayedEvents.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {displayedEvents.map((ev) => (
              <TicketCard
                key={ev.id}
                eventId={ev.id}
                artistName={ev.artist.name}
                eventDate={ev.eventDate}
                timeText={ev.timeText}
                venueName={ev.venue.name}
                district={ev.venue.district}
                province={ev.venue.province}
                posterUrl={ev.posterUrl}
                notes={ev.notes}
                onFavoriteToggled={(favorited) =>
                  handleOwnerUnfavorite(ev.id, favorited)
                }
              />
            ))}
          </div>
        ) : (
          <ClayCard padding="lg" className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-[#F4F6FA]">
              <Heart className="h-6 w-6 text-[#94A3B8]" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#1B2232]">
              {activeTab === "upcoming" && stats.totalFavorites > 0
                ? "ยังไม่มีงานที่กำลังจะมาถึงในช่วงนี้"
                : "ยังไม่มีงานคอนเสิร์ตที่ปักหมุดไว้"}
            </h3>
            <p className="mt-1.5 text-sm text-[#647087]">
              กดรูปหัวใจบนแผนที่ประเทศไทยหรือการ์ดคอนเสิร์ตเพื่อสะสม Concert Pass
              ลงในบัตรติ่งใบนี้
            </p>
            <div className="mt-5">
              <Link
                href="/"
                className="clay-button-lime inline-flex px-5 py-2.5 text-sm"
              >
                <Compass className="h-4 w-4" />
                ไปสำรวจแผนที่คอนเสิร์ต
              </Link>
            </div>
          </ClayCard>
        )}
      </section>
    </div>
  );
}
