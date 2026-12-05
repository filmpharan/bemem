"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Loader2,
  LogIn,
  MapPin,
  MessageSquareHeart,
  Music2,
  PenLine,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { ConcertAvatar } from "@/components/profile/ConcertAvatar";
import { ClayButton } from "@/components/ui/ClayButton";
import type { SafeUser } from "@/lib/auth";
import {
  ARTIST_VIBE_TAGS,
  VENUE_VIBE_TAGS,
  type PastEventOptionDTO,
  type ReviewDTO,
  type ReviewsApiResponse,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";

type DiscoveryAxis = "all" | "artist" | "venue" | "organizer";

function formatThaiDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(d);
}

export function ReviewsWorkspace() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [axis, setAxis] = useState<DiscoveryAxis>("all");
  const [selectedArtist, setSelectedArtist] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [selectedVenue, setSelectedVenue] = useState<string>("");
  const [selectedOrganizer, setSelectedOrganizer] = useState<string>("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(1);

  const [reviews, setReviews] = useState<ReviewDTO[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  const [vibeCounts, setVibeCounts] = useState<{
    artist: Record<string, number>;
    venue: Record<string, number>;
  }>({ artist: {}, venue: {} });
  const [facets, setFacets] = useState<ReviewsApiResponse["facets"]>({
    artists: [],
    venues: [],
    organizers: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  // Composer Modal state
  const [showComposer, setShowComposer] = useState(false);
  const [pastEvents, setPastEvents] = useState<PastEventOptionDTO[]>([]);
  const [pastSearch, setPastSearch] = useState("");
  const [pastPage, setPastPage] = useState(1);
  const [pastHasMore, setPastHasMore] = useState(false);
  const [isLoadingPast, setIsLoadingPast] = useState(false);

  const [pickedEvent, setPickedEvent] = useState<PastEventOptionDTO | null>(null);
  const [selectedBandIds, setSelectedBandIds] = useState<string[]>([]);
  const [rating, setRating] = useState(5);
  const [artistVibes, setArtistVibes] = useState<string[]>([]);
  const [venueVibes, setVenueVibes] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Check auth once on mount
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data: { user?: SafeUser | null }) => setUser(data.user ?? null))
      .catch(() => setUser(null));
  }, []);

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 240);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  // Fetch paginated reviews lazily
  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "12");
      if (selectedArtist) params.set("artistId", selectedArtist.id);
      if (selectedVenue) params.set("venue", selectedVenue);
      if (selectedOrganizer) params.set("organizer", selectedOrganizer);
      if (debouncedQ) params.set("q", debouncedQ);

      const res = await fetch(`/api/reviews?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as ReviewsApiResponse;
      setReviews(data.reviews);
      setPagination(data.pagination);
      setVibeCounts(data.vibeCounts);
      setFacets(data.facets);
    } finally {
      setIsLoading(false);
    }
  }, [page, selectedArtist, selectedVenue, selectedOrganizer, debouncedQ]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  // Load paginated past events ONLY when composer modal opens
  const loadPastEvents = useCallback(
    async (nextPage: number, query: string, append: boolean) => {
      setIsLoadingPast(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(nextPage));
        params.set("limit", "20");
        if (query.trim()) params.set("q", query.trim());

        const res = await fetch(`/api/reviews/past-events?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: PastEventOptionDTO[];
          pagination: { hasMore: boolean };
        };
        setPastEvents((prev) =>
          append ? [...prev, ...data.items] : data.items
        );
        setPastHasMore(data.pagination.hasMore);
        setPastPage(nextPage);
      } finally {
        setIsLoadingPast(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!showComposer || !user) return;
    const t = window.setTimeout(() => {
      loadPastEvents(1, pastSearch, false);
    }, 200);
    return () => window.clearTimeout(t);
  }, [showComposer, user, pastSearch, loadPastEvents]);

  const clearEntityFilters = () => {
    setSelectedArtist(null);
    setSelectedVenue("");
    setSelectedOrganizer("");
    setPage(1);
  };

  const handleFilterArtist = (artist: { id: string; name: string }) => {
    setAxis("artist");
    setSelectedArtist(artist);
    setSelectedVenue("");
    setSelectedOrganizer("");
    setPage(1);
  };

  const handleFilterVenue = (venueName: string) => {
    setAxis("venue");
    setSelectedArtist(null);
    setSelectedVenue(venueName);
    setSelectedOrganizer("");
    setPage(1);
  };

  const handleFilterOrganizer = (orgName: string) => {
    setAxis("organizer");
    setSelectedArtist(null);
    setSelectedVenue("");
    setSelectedOrganizer(orgName);
    setPage(1);
  };

  const handlePickEvent = (item: PastEventOptionDTO) => {
    setPickedEvent(item);
    setSubmitError(null);
    if (item.targetType === "EVENT" && item.artistId) {
      setSelectedBandIds([item.artistId]);
    } else {
      setSelectedBandIds(item.lineupArtists.slice(0, 3).map((a) => a.id));
    }
  };

  const toggleTag = (
    list: string[],
    setList: (next: string[]) => void,
    tag: string
  ) => {
    setList(
      list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]
    );
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickedEvent) {
      setSubmitError("กรุณาเลือกงานคอนเสิร์ตที่เพิ่งจบไปก่อนเขียนรีวิว");
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: pickedEvent.targetType,
          eventId: pickedEvent.targetType === "EVENT" ? pickedEvent.id : undefined,
          specialEventId:
            pickedEvent.targetType === "SPECIAL_EVENT"
              ? pickedEvent.id
              : undefined,
          taggedArtistIds: selectedBandIds,
          rating,
          artistVibeTags: artistVibes,
          venueVibeTags: venueVibes,
          comment,
        }),
      });

      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถบันทึกรีวิวได้");
      }

      // Reset composer & refresh feed
      setShowComposer(false);
      setPickedEvent(null);
      setSelectedBandIds([]);
      setRating(5);
      setArtistVibes([]);
      setVenueVibes([]);
      setComment("");
      setPage(1);
      loadReviews();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการส่งรีวิว"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveFilter = Boolean(
    selectedArtist || selectedVenue || selectedOrganizer || debouncedQ
  );

  const vibeEntries = [
    ...Object.entries(vibeCounts.artist).map(([tag, count]) => ({
      tag,
      count,
      group: "artist" as const,
    })),
    ...Object.entries(vibeCounts.venue).map(([tag, count]) => ({
      tag,
      count,
      group: "venue" as const,
    })),
  ].sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับหน้าแผนที่
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-500/18 text-rose-400">
              <MessageSquareHeart className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                After-Show Reviews
              </h1>
              <p className="text-xs text-zinc-400 sm:text-sm">
                รีวิวหลังเวทีแบบแยก 3 แกน — เช็กโชว์สดศิลปิน ระบบเสียงร้าน และผู้จัดก่อนกดบัตร
              </p>
            </div>
          </div>
        </div>

        <ClayButton
          variant="lime"
          size="md"
          onClick={() => setShowComposer(true)}
        >
          <PenLine className="h-4 w-4" />
          แชร์รีวิวงานที่เพิ่งจบไป
        </ClayButton>
      </div>

      {/* 3-Axis Discovery Switcher + Search */}
      <div className="space-y-3">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
          {(
            [
              { id: "all", label: "ทั้งหมด", icon: Sparkles },
              { id: "artist", label: "ศิลปิน / วง (#Artist)", icon: Music2 },
              { id: "venue", label: "ร้าน / สถานที่ (#Venue)", icon: MapPin },
              {
                id: "organizer",
                label: "Event / ผู้จัด (#Event)",
                icon: Calendar,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = axis === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setAxis(tab.id);
                  if (tab.id === "all") clearEntityFilters();
                }}
                className={cn(
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all duration-200",
                  active
                    ? "clay-nav-active"
                    : "border border-white/10 bg-[#16161C] text-zinc-300 hover:border-white/25 hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Entity Facet Pills for the active Axis */}
        {axis === "artist" && facets.artists.length > 0 ? (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
            {facets.artists.map((a) => {
              const active = selectedArtist?.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() =>
                    active ? clearEntityFilters() : handleFilterArtist(a)
                  }
                  className={cn(
                    "shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "bg-[#FF5F1F] text-white"
                      : "border border-white/10 bg-[#141418] text-zinc-300 hover:border-white/25"
                  )}
                >
                  #{a.name} ({a.count})
                </button>
              );
            })}
          </div>
        ) : null}

        {axis === "venue" && facets.venues.length > 0 ? (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
            {facets.venues.map((v) => {
              const active = selectedVenue === v.name;
              return (
                <button
                  key={v.name}
                  type="button"
                  onClick={() =>
                    active ? clearEntityFilters() : handleFilterVenue(v.name)
                  }
                  className={cn(
                    "shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "bg-cyan-500 text-black"
                      : "border border-white/10 bg-[#141418] text-zinc-300 hover:border-white/25"
                  )}
                >
                  #{v.name} ({v.count})
                </button>
              );
            })}
          </div>
        ) : null}

        {axis === "organizer" && facets.organizers.length > 0 ? (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
            {facets.organizers.map((o) => {
              const active = selectedOrganizer === o.name;
              return (
                <button
                  key={o.name}
                  type="button"
                  onClick={() =>
                    active ? clearEntityFilters() : handleFilterOrganizer(o.name)
                  }
                  className={cn(
                    "shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "bg-violet-500 text-white"
                      : "border border-white/10 bg-[#141418] text-zinc-300 hover:border-white/25"
                  )}
                >
                  #{o.name} ({o.count})
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Search + Active Entity Chip */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ค้นหาชื่อศิลปิน, ร้าน, ผู้จัด หรือคำรีวิว..."
              className="clay-inset-pill w-full py-2.5 pl-10 pr-9 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-zinc-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          {hasActiveFilter ? (
            <button
              type="button"
              onClick={() => {
                clearEntityFilters();
                setSearchInput("");
                setAxis("all");
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/12 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              ล้างตัวกรอง
            </button>
          ) : null}
        </div>
      </div>

      {/* Aggregated Vibe Tag Counts for Active Filter */}
      {vibeEntries.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/8 bg-[#121216] p-3">
          <span className="mr-1 text-[11px] font-bold text-zinc-400">
            สรุปฟีลงาน ({pagination.total} รีวิว):
          </span>
          {vibeEntries.map((item) => (
            <span
              key={`${item.group}-${item.tag}`}
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                item.group === "artist"
                  ? "bg-[#FF5F1F]/18 text-[#FF8C5A]"
                  : "bg-cyan-500/15 text-cyan-300"
              )}
            >
              {item.tag} • {item.count}
            </span>
          ))}
        </div>
      ) : null}

      {/* Review Feed */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-3xl border border-white/8 bg-[#141418]"
            />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/12 bg-[#121216] px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <MessageSquareHeart className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-extrabold text-white">
            {hasActiveFilter
              ? "ยังไม่พบรีวิวที่ตรงกับตัวกรองนี้"
              : "ยังไม่มีรีวิวหลังเวที เป็นคนแรกที่รีวิวได้เลย!"}
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            เลือกงานคอนเสิร์ตที่เพิ่งจบไป แล้วแชร์ฟีลโชว์สดและระบบเสียงให้เพื่อนๆ ก่อนกดบัตรรอบหน้า
          </p>
          <div className="mt-4">
            <ClayButton
              variant="lime"
              size="sm"
              onClick={() => setShowComposer(true)}
            >
              <PenLine className="h-3.5 w-3.5" />
              เขียนรีวิวแรก
            </ClayButton>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="flex flex-col justify-between gap-3 rounded-3xl border border-white/10 bg-[#141418] p-4 transition-colors duration-200 hover:border-white/20"
              >
                <div className="space-y-3">
                  {/* Author + Rating */}
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/u/${rev.author.username}`}
                      className="flex items-center gap-2 hover:opacity-85"
                    >
                      <ConcertAvatar
                        displayName={rev.author.displayName}
                        avatarColor={rev.author.avatarColor}
                        size={30}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">
                          {rev.author.displayName}
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          {formatThaiDate(rev.createdAt)}
                        </p>
                      </div>
                    </Link>

                    <div className="flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className="h-3 w-3"
                          fill={i < rev.rating ? "currentColor" : "none"}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Event Title & Date */}
                  <div className="text-xs text-zinc-400">
                    <span className="font-bold text-zinc-200">
                      {rev.eventTitle}
                    </span>
                    {rev.eventDate ? (
                      <span className="ml-1.5 text-[11px] text-zinc-500">
                        ({formatThaiDate(rev.eventDate)})
                      </span>
                    ) : null}
                  </div>

                  {/* Comment */}
                  <p className="text-sm leading-relaxed text-zinc-200">
                    {rev.comment}
                  </p>

                  {/* Vibe Tags */}
                  {(rev.artistVibeTags.length > 0 ||
                    rev.venueVibeTags.length > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {rev.artistVibeTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[#FF5F1F]/16 px-2.5 py-0.5 text-[11px] font-semibold text-[#FF8C5A]"
                        >
                          {tag}
                        </span>
                      ))}
                      {rev.venueVibeTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-cyan-500/14 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Clickable 3-Axis Entity Tags */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-3">
                  {rev.taggedArtists.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handleFilterArtist(a)}
                      className="cursor-pointer rounded-full border border-[#FF5F1F]/30 bg-[#FF5F1F]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#FF8C5A] transition-colors hover:bg-[#FF5F1F]/25"
                    >
                      #{a.name}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleFilterVenue(rev.venueName)}
                    className="cursor-pointer rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300 transition-colors hover:bg-cyan-500/25"
                  >
                    #{rev.venueName}
                  </button>

                  {rev.organizerTag ? (
                    <button
                      type="button"
                      onClick={() => handleFilterOrganizer(rev.organizerTag!)}
                      className="cursor-pointer rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-bold text-violet-300 transition-colors hover:bg-violet-500/25"
                    >
                      #{rev.organizerTag}
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-center gap-2 pt-2">
              <ClayButton
                variant="neutral"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ก่อนหน้า
              </ClayButton>
              <span className="text-xs font-semibold text-zinc-400">
                หน้า {pagination.page} / {pagination.totalPages}
              </span>
              <ClayButton
                variant="neutral"
                size="sm"
                disabled={!pagination.hasMore}
                onClick={() => setPage((p) => p + 1)}
              >
                ถัดไป
              </ClayButton>
            </div>
          ) : null}
        </div>
      )}

      {/* Composer Modal / Drawer */}
      {showComposer ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แชร์รีวิวงานที่เพิ่งจบไป"
          onClick={() => setShowComposer(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[1.75rem] border border-white/12 bg-[#141418] p-5 shadow-2xl sm:p-6"
          >
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              aria-label="ปิดหน้าต่าง"
              className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/8 text-zinc-400 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="pr-10 text-lg font-extrabold text-white">
              แชร์รีวิวงานที่เพิ่งจบไป
            </h2>

            {!user ? (
              <div className="mt-4 space-y-4 rounded-2xl border border-white/10 bg-[#0E0E12] p-5 text-center">
                <p className="text-sm font-semibold text-zinc-200">
                  เข้าสู่ระบบเพื่อเขียนรีวิวและสะสมประวัติคอนเสิร์ตของคุณ
                </p>
                <Link
                  href="/auth"
                  className="clay-button-lime inline-flex px-5 py-2.5 text-sm"
                >
                  <LogIn className="h-4 w-4" />
                  เข้าสู่ระบบเพื่อเขียนรีวิว
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
                {submitError ? (
                  <div className="flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                {/* Step 1: Pick a Past Event */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-zinc-300">
                    1. เลือกงานที่เพิ่งจบไป *
                  </label>
                  {pickedEvent ? (
                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#FF5F1F]/40 bg-[#FF5F1F]/12 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-white">
                          {pickedEvent.title}
                        </p>
                        <p className="text-[11px] text-zinc-300">
                          {formatThaiDate(pickedEvent.dateIso)} •{" "}
                          {pickedEvent.province}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPickedEvent(null)}
                        className="cursor-pointer rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-zinc-200 hover:bg-white/20"
                      >
                        เปลี่ยนงาน
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={pastSearch}
                        onChange={(e) => setPastSearch(e.target.value)}
                        placeholder="ค้นหางานที่ผ่านมา (ชื่อศิลปิน / ร้าน / จังหวัด)..."
                        className="clay-inset-pill w-full px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
                      />
                      <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-2xl border border-white/8 bg-[#0E0E12] p-2">
                        {isLoadingPast && pastEvents.length === 0 ? (
                          <div className="flex justify-center py-6">
                            <Loader2 className="h-5 w-5 animate-spin text-[#FF5F1F]" />
                          </div>
                        ) : pastEvents.length === 0 ? (
                          <p className="py-5 text-center text-xs text-zinc-500">
                            ไม่พบงานที่จบไปแล้วที่ตรงกับคำค้นหา
                          </p>
                        ) : (
                          <>
                            {pastEvents.map((item) => (
                              <button
                                key={`${item.targetType}-${item.id}`}
                                type="button"
                                onClick={() => handlePickEvent(item)}
                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/8"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-bold text-zinc-100">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-zinc-500">
                                    {formatThaiDate(item.dateIso)} •{" "}
                                    {item.province}
                                  </p>
                                </div>
                                <span className="shrink-0 rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-bold text-zinc-400">
                                  เลือก
                                </span>
                              </button>
                            ))}
                            {pastHasMore ? (
                              <button
                                type="button"
                                onClick={() =>
                                  loadPastEvents(pastPage + 1, pastSearch, true)
                                }
                                className="w-full cursor-pointer py-1.5 text-center text-xs font-semibold text-[#FF8C5A] hover:underline"
                              >
                                โหลดงานที่ผ่านมาเพิ่มเติม...
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Multi-band selection for SpecialEvent */}
                {pickedEvent?.targetType === "SPECIAL_EVENT" &&
                pickedEvent.lineupArtists.length > 0 ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-zinc-300">
                      แท็กศิลปิน / วงที่ได้ดูในงานนี้
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {pickedEvent.lineupArtists.map((band) => {
                        const checked = selectedBandIds.includes(band.id);
                        return (
                          <button
                            key={band.id}
                            type="button"
                            onClick={() =>
                              toggleTag(
                                selectedBandIds,
                                setSelectedBandIds,
                                band.id
                              )
                            }
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-all",
                              checked
                                ? "bg-[#FF5F1F] text-white"
                                : "border border-white/10 bg-[#1C1C24] text-zinc-300"
                            )}
                          >
                            {checked ? <Check className="h-3 w-3" /> : null}
                            {band.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Step 2: Star Rating */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-zinc-300">
                    2. ให้คะแนนภาพรวม ({rating}/5)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`${star} ดาว`}
                        className="cursor-pointer p-1 text-amber-400 transition-transform hover:scale-110"
                      >
                        <Star
                          className="h-6 w-6"
                          fill={star <= rating ? "currentColor" : "none"}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Step 3: Vibe Tags (Artist & Venue) */}
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#FF8C5A]">
                      ฝั่งศิลปิน &amp; โชว์
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ARTIST_VIBE_TAGS.map((tag) => {
                        const active = artistVibes.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              toggleTag(artistVibes, setArtistVibes, tag)
                            }
                            className={cn(
                              "cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                              active
                                ? "bg-[#FF5F1F] text-white"
                                : "border border-white/10 bg-[#1A1A22] text-zinc-300 hover:border-white/25"
                            )}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-cyan-300">
                      ฝั่งร้าน &amp; ผู้จัด
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {VENUE_VIBE_TAGS.map((tag) => {
                        const active = venueVibes.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              toggleTag(venueVibes, setVenueVibes, tag)
                            }
                            className={cn(
                              "cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                              active
                                ? "bg-cyan-500 text-black"
                                : "border border-white/10 bg-[#1A1A22] text-zinc-300 hover:border-white/25"
                            )}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Step 4: Comment */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-zinc-300">
                    3. เล่าประสบการณ์หลังเวที *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="ระบบเสียงเป็นยังไง? ศิลปินเล่นสดเดือดแค่ไหน? ที่จอดรถหรือคิวเข้างานโอเคไหม?"
                    className="clay-inset-pill w-full rounded-2xl px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <ClayButton
                    type="button"
                    variant="neutral"
                    size="md"
                    onClick={() => setShowComposer(false)}
                  >
                    ยกเลิก
                  </ClayButton>
                  <ClayButton
                    type="submit"
                    variant="lime"
                    size="md"
                    disabled={isSubmitting || !pickedEvent}
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <PenLine className="h-4 w-4" />
                    )}
                    โพสต์รีวิว
                  </ClayButton>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
