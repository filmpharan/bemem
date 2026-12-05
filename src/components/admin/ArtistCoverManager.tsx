"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Images,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { CoverPickerModal } from "@/components/admin/CoverPickerModal";
import { getPosterGradient } from "@/components/events/PortraitCardFrame";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";

interface AdminArtistRow {
  id: string;
  name: string;
  coverImageUrl: string | null;
  _count: {
    events: number;
  };
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_COVER_BYTES = 5 * 1024 * 1024;

export function ArtistCoverManager() {
  const [artists, setArtists] = useState<AdminArtistRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busyArtistId, setBusyArtistId] = useState<string | null>(null);
  const [pickerArtist, setPickerArtist] = useState<AdminArtistRow | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const loadArtists = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/artists?scope=all", { cache: "no-store" });
      if (!res.ok) throw new Error("ไม่สามารถโหลดรายชื่อศิลปินได้");
      const data = (await res.json()) as { artists: AdminArtistRow[] };
      setArtists(data.artists ?? []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล"
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArtists();
  }, [loadArtists]);

  const filteredArtists = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return artists;
    return artists.filter((a) => a.name.toLowerCase().includes(q));
  }, [artists, search]);

  const uploadedCount = useMemo(
    () => artists.filter((a) => Boolean(a.coverImageUrl)).length,
    [artists]
  );

  const handleUploadCover = async (artist: AdminArtistRow, file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrorMessage("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP เท่านั้น");
      return;
    }

    if (file.size > MAX_COVER_BYTES) {
      setErrorMessage("ขนาดไฟล์ภาพปกต้องไม่เกิน 5MB");
      return;
    }

    setBusyArtistId(artist.id);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/artists/${artist.id}/cover`, {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        artist?: AdminArtistRow;
        error?: string;
      };

      if (!res.ok || !data.artist) {
        throw new Error(data.error || "อัปโหลดภาพปกไม่สำเร็จ");
      }

      setArtists((prev) =>
        prev.map((item) => (item.id === artist.id ? data.artist! : item))
      );
      setSuccessMessage(`อัปเดตภาพปกของ "${artist.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ไม่สามารถอัปโหลดภาพปกได้"
      );
    } finally {
      setBusyArtistId(null);
      const input = fileInputRefs.current[artist.id];
      if (input) input.value = "";
    }
  };

  const handlePickExistingCover = async (
    artist: AdminArtistRow,
    coverUrl: string
  ) => {
    setPickerArtist(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyArtistId(artist.id);

    try {
      const res = await fetch(`/api/artists/${artist.id}/cover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverImageUrl: coverUrl }),
      });

      const data = (await res.json()) as {
        artist?: AdminArtistRow;
        error?: string;
      };

      if (!res.ok || !data.artist) {
        throw new Error(data.error || "เลือกภาพปกไม่สำเร็จ");
      }

      setArtists((prev) =>
        prev.map((item) => (item.id === artist.id ? data.artist! : item))
      );
      setSuccessMessage(`กำหนดภาพปกให้ "${artist.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ไม่สามารถกำหนดภาพปกได้"
      );
    } finally {
      setBusyArtistId(null);
    }
  };

  const handleClearCover = async (artist: AdminArtistRow) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyArtistId(artist.id);

    try {
      const res = await fetch(`/api/artists/${artist.id}/cover`, {
        method: "DELETE",
      });

      const data = (await res.json()) as {
        artist?: AdminArtistRow;
        error?: string;
      };

      if (!res.ok || !data.artist) {
        throw new Error(data.error || "ล้างภาพปกไม่สำเร็จ");
      }

      setArtists((prev) =>
        prev.map((item) => (item.id === artist.id ? data.artist! : item))
      );
      setSuccessMessage(
        `รีเซ็ต "${artist.name}" กลับเป็น Gradient Poster เรียบร้อยแล้ว`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ไม่สามารถล้างภาพปกได้"
      );
    } finally {
      setBusyArtistId(null);
    }
  };

  return (
    <ClayCard padding="lg" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white">
            จัดการภาพปกการ์ดศิลปิน
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            ศิลปินทั้งหมด {artists.length} คน • อัปโหลดปกแล้ว {uploadedCount} คน
            (หากไม่ใส่ภาพ จะแสดง Gradient Poster อัตโนมัติ)
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อศิลปิน..."
              aria-label="ค้นหาชื่อศิลปิน"
              className="clay-inset-pill w-full py-2 pl-8 pr-7 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-zinc-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <ClayButton
            variant="neutral"
            size="sm"
            onClick={loadArtists}
            disabled={isLoading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            รีเฟรช
          </ClayButton>
        </div>
      </div>

      {errorMessage ? (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-xs font-semibold text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="animate-pulse space-y-2.5 rounded-2xl bg-[#1A1A22] p-3"
            >
              <div className="mx-auto h-36 w-28 rounded-2xl bg-white/8" />
              <div className="h-8 w-full rounded-full bg-white/8" />
            </div>
          ))}
        </div>
      ) : filteredArtists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/12 bg-[#0F0F13] px-6 py-10 text-center text-sm text-zinc-500">
          ไม่พบศิลปินที่ตรงกับคำค้นหา
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredArtists.map((artist) => {
            const isBusy = busyArtistId === artist.id;
            const hasCover = Boolean(artist.coverImageUrl);

            return (
              <div
                key={artist.id}
                className="flex flex-col items-center rounded-3xl border border-white/10 bg-[#101015] p-3"
              >
                {/* Live Portrait Card Preview */}
                <div className="relative h-[132px] w-[102px] overflow-hidden rounded-2xl border border-white/15 bg-[#16161C] shadow-lg">
                  <span className="absolute right-1.5 top-1.5 z-10 inline-flex min-w-[20px] items-center justify-center rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-extrabold text-white ring-1 ring-white/15">
                    {artist._count.events}
                  </span>

                  {hasCover ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={artist.coverImageUrl!}
                        alt={artist.name}
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-2 pb-1.5 pt-5">
                        <p className="truncate text-center text-[11px] font-extrabold text-white">
                          {artist.name}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div
                      style={{ background: getPosterGradient(artist.name) }}
                      className="relative flex h-full w-full flex-col justify-end p-2"
                    >
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                      <span className="relative z-10 line-clamp-3 break-words text-xs font-extrabold leading-tight text-white">
                        {artist.name}
                      </span>
                    </div>
                  )}

                  {isBusy ? (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-xs">
                      <Loader2 className="h-5 w-5 animate-spin text-[#FF5F1F]" />
                    </div>
                  ) : null}
                </div>

                <p className="mt-2.5 w-full truncate text-center text-xs font-bold text-zinc-100">
                  {artist.name}
                </p>

                <input
                  ref={(el) => {
                    fileInputRefs.current[artist.id] = el;
                  }}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (selected) {
                      handleUploadCover(artist, selected);
                    }
                  }}
                />

                <div className="mt-2.5 flex w-full flex-col gap-1.5">
                  <ClayButton
                    variant="lime"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => fileInputRefs.current[artist.id]?.click()}
                    className="w-full px-2.5 py-1.5 text-[11px]"
                  >
                    <ImagePlus className="h-3.5 w-3.5 shrink-0" />
                    {hasCover ? "เปลี่ยนภาพปก" : "อัปโหลดภาพปก"}
                  </ClayButton>

                  <ClayButton
                    variant="neutral"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => setPickerArtist(artist)}
                    className="w-full px-2.5 py-1.5 text-[11px]"
                  >
                    <Images className="h-3.5 w-3.5 shrink-0" />
                    เลือกจากคลังปก
                  </ClayButton>

                  {hasCover ? (
                    <ClayButton
                      variant="neutral"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleClearCover(artist)}
                      className="w-full border-rose-500/30 px-2.5 py-1.5 text-[11px] text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" />
                      รีเซ็ตเป็น Gradient
                    </ClayButton>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CoverPickerModal
        open={Boolean(pickerArtist)}
        targetName={pickerArtist?.name ?? ""}
        onSelect={(url) => {
          if (pickerArtist) handlePickExistingCover(pickerArtist, url);
        }}
        onClose={() => setPickerArtist(null)}
      />
    </ClayCard>
  );
}
