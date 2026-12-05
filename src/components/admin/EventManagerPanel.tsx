"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Loader2,
  MapPin,
  Music2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";
import type {
  ConcertEventDTO,
  FilteredEventsResponse,
} from "@/lib/events-query";
import { THAI_PROVINCES_SORTED } from "@/lib/thai-provinces";

const thaiDateFormatter = new Intl.DateTimeFormat("th-TH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

function toBangkokDateInputValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const bangkokOffsetMs = 7 * 60 * 60 * 1000;
  const bkk = new Date(date.getTime() + bangkokOffsetMs);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bkk.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface EditDraft {
  artistName: string;
  date: string;
  timeText: string;
  venueName: string;
  district: string;
  province: string;
  organizer: string;
  notes: string;
}

type StatusFilter = "upcoming" | "past" | "all";

function getBangkokStartOfTodayMs(): number {
  const now = new Date();
  const bkkOffsetMs = 7 * 60 * 60 * 1000;
  const bkk = new Date(now.getTime() + bkkOffsetMs);
  return (
    Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate(), 0, 0, 0) -
    bkkOffsetMs
  );
}

export function EventManagerPanel() {
  const [events, setEvents] = useState<ConcertEventDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("upcoming");
  const startOfTodayMs = useMemo(() => getBangkokStartOfTodayMs(), []);

  // Delete inline confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2500);
  };

  const fetchAllEvents = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/events?scope=all", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("ไม่สามารถโหลดรายการคอนเสิร์ตได้");
      }
      const data = (await res.json()) as FilteredEventsResponse;
      setEvents(data.events ?? []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล"
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllEvents();
  }, [fetchAllEvents]);

  const statusCounts = useMemo(() => {
    let upcoming = 0;
    let past = 0;
    for (const ev of events) {
      if (new Date(ev.eventDate).getTime() < startOfTodayMs) past += 1;
      else upcoming += 1;
    }
    return { upcoming, past, all: events.length };
  }, [events, startOfTodayMs]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      const isPast = new Date(ev.eventDate).getTime() < startOfTodayMs;
      if (statusFilter === "upcoming" && isPast) return false;
      if (statusFilter === "past" && !isPast) return false;
      if (!q) return true;
      return (
        ev.artist.name.toLowerCase().includes(q) ||
        ev.venue.name.toLowerCase().includes(q) ||
        ev.venue.district.toLowerCase().includes(q) ||
        ev.venue.province.toLowerCase().includes(q) ||
        (ev.organizer ?? "").toLowerCase().includes(q) ||
        (ev.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [events, search, statusFilter, startOfTodayMs]);

  const startEdit = (ev: ConcertEventDTO) => {
    setActionError(null);
    setConfirmDeleteId(null);
    setEditingId(ev.id);
    setEditDraft({
      artistName: ev.artist.name,
      date: toBangkokDateInputValue(ev.eventDate),
      timeText: ev.timeText ?? "",
      venueName: ev.venue.name,
      district: ev.venue.district,
      province: ev.venue.province,
      organizer: ev.organizer ?? "",
      notes: ev.notes ?? "",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft(null);
    setActionError(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editDraft) return;
    setActionError(null);
    setIsSavingEdit(true);

    try {
      const res = await fetch(`/api/events/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editDraft),
      });

      const data = (await res.json()) as {
        event?: ConcertEventDTO;
        error?: string;
      };

      if (!res.ok || !data.event) {
        throw new Error(data.error || "ไม่สามารถบันทึกการแก้ไขได้");
      }

      setEvents((prev) =>
        prev
          .map((item) => (item.id === id ? data.event! : item))
          .sort(
            (a, b) =>
              new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()
          )
      );
      setEditingId(null);
      setEditDraft(null);
      showToast("บันทึกการแก้ไขเรียบร้อยแล้ว");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการแก้ไข"
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);

    try {
      const res = await fetch(`/api/events/${id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { deleted?: boolean; error?: string };

      if (!res.ok || !data.deleted) {
        throw new Error(data.error || "ไม่สามารถลบงานคอนเสิร์ตได้");
      }

      setEvents((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      if (editingId === id) {
        setEditingId(null);
        setEditDraft(null);
      }
      showToast("ลบงานคอนเสิร์ตออกจากระบบแล้ว");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการลบข้อมูล"
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Toolbar Card */}
      <ClayCard padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              ตารางคอนเสิร์ตที่บันทึกไว้ทั้งหมด{" "}
              <span className="text-[#FF8C5A]">({filteredEvents.length})</span>
            </h2>
            <p className="text-xs text-zinc-400">
              แก้ไขคำสะกด วันที่ สถานที่ ผู้จัดงาน หรือลบงานที่ยกเลิกได้ทันทีจากฐานข้อมูล
              SQLite
            </p>
          </div>

          <ClayButton
            variant="neutral"
            size="sm"
            onClick={fetchAllEvents}
            disabled={isLoading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            รีเฟรช
          </ClayButton>
        </div>

        {/* Status Filter Pills: กำลังจะมาถึง / จบแล้ว / ทั้งหมด */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "upcoming", label: `กำลังจะมาถึง (${statusCounts.upcoming})` },
              { id: "past", label: `จบแล้ว (${statusCounts.past})` },
              { id: "all", label: `ทั้งหมด (${statusCounts.all})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={
                statusFilter === tab.id
                  ? "clay-nav-active cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold"
                  : "cursor-pointer rounded-full border border-white/10 bg-[#18181F] px-3.5 py-1.5 text-xs font-semibold text-zinc-400 hover:border-white/25 hover:text-white"
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อศิลปิน, ชื่อร้าน, ผู้จัดงาน, อำเภอ หรือจังหวัด..."
            aria-label="ค้นหาตารางงานทั้งหมด"
            className="clay-inset-pill w-full py-2.5 pl-11 pr-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="ล้างคำค้นหา"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[#7A8396] hover:bg-white hover:text-[#1B2232]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </ClayCard>

      {/* Success Toast */}
      {toastMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-[#ECFCCB] px-4 py-3 text-sm font-semibold text-[#3F6212] shadow-sm"
        >
          <Check className="h-4 w-4 shrink-0" />
          {toastMessage}
        </div>
      ) : null}

      {/* Error Banner */}
      {loadError || actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError || actionError}</span>
        </div>
      ) : null}

      {/* 3D Claymorphism Loading Skeletons */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((idx) => (
            <ClayCard
              key={idx}
              padding="md"
              className="animate-pulse space-y-3"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="h-5 w-44 rounded-full bg-[#E4E9F2]" />
                <div className="h-7 w-28 rounded-full bg-[#E4E9F2]" />
              </div>
              <div className="h-4 w-64 rounded-full bg-[#ECEFF5]" />
              <div className="h-4 w-52 rounded-full bg-[#ECEFF5]" />
            </ClayCard>
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <ClayCard padding="lg" className="text-center">
          <p className="text-base font-bold text-[#1B2232]">
            {search
              ? `ไม่พบงานคอนเสิร์ตที่ตรงกับ "${search}"`
              : "ยังไม่มีตารางคอนเสิร์ตในฐานข้อมูล"}
          </p>
          <p className="mt-1 text-sm text-[#647087]">
            {search
              ? "ลองล้างคำค้นหาเพื่อดูรายการคอนเสิร์ตทั้งหมด"
              : "เริ่มอัปโหลดโปสเตอร์ในแท็บแรกเพื่อเพิ่มงานคอนเสิร์ต"}
          </p>
          {search ? (
            <div className="mt-4">
              <ClayButton
                variant="lime"
                size="sm"
                onClick={() => setSearch("")}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                ล้างตัวกรองทั้งหมด
              </ClayButton>
            </div>
          ) : null}
        </ClayCard>
      ) : (
        <div className="space-y-4">
          {filteredEvents.map((ev) => {
            const isEditing = editingId === ev.id && editDraft !== null;
            const isConfirmingDelete = confirmDeleteId === ev.id;
            const isDeleting = deletingId === ev.id;
            const isPast = new Date(ev.eventDate).getTime() < startOfTodayMs;
            const formattedDate = thaiDateFormatter.format(
              new Date(ev.eventDate)
            );

            return (
              <ClayCard key={ev.id} padding="md" className="space-y-4">
                {!isEditing ? (
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-base font-bold text-white">
                          <Music2 className="h-4 w-4 shrink-0 text-[#FF5F1F]" />
                          {ev.artist.name}
                        </span>
                        <span className="clay-inset-pill inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold text-zinc-300">
                          <MapPin className="h-3 w-3 text-cyan-400" />
                          {ev.venue.province}
                        </span>
                        {isPast ? (
                          <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] font-bold text-zinc-400">
                            จบแล้ว
                          </span>
                        ) : null}
                        {ev.organizer ? (
                          <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-300">
                            ผู้จัด: {ev.organizer}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[#FF5F1F]" />
                          {formattedDate}
                        </span>
                        {ev.timeText ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-[#FF5F1F]" />
                            {ev.timeText}
                          </span>
                        ) : null}
                      </div>

                      <p className="text-sm font-semibold text-zinc-200">
                        {ev.venue.name}
                        {ev.venue.district ? (
                          <span className="font-normal text-zinc-500">
                            {" "}
                            • {ev.venue.district}
                          </span>
                        ) : null}
                      </p>

                      {ev.notes ? (
                        <p className="text-xs text-zinc-500">{ev.notes}</p>
                      ) : null}
                    </div>

                    {/* Action Controls */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDelete(ev.id)}
                            disabled={isDeleting}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:opacity-60"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            ยืนยันลบ?
                          </button>
                          <ClayButton
                            variant="neutral"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={isDeleting}
                          >
                            ยกเลิก
                          </ClayButton>
                        </>
                      ) : (
                        <>
                          <ClayButton
                            variant="neutral"
                            size="sm"
                            onClick={() => startEdit(ev)}
                          >
                            <Pencil className="h-3.5 w-3.5 text-[#65A30D]" />
                            แก้ไข
                          </ClayButton>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditDraft(null);
                              setConfirmDeleteId(ev.id);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ลบ
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Inline Edit Form */
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1B2232]">
                        <Pencil className="h-4 w-4 text-[#65A30D]" />
                        แก้ไขข้อมูลคอนเสิร์ต
                      </span>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        disabled={isSavingEdit}
                        className="cursor-pointer rounded-full p-1 text-[#7A8396] hover:bg-[#F2F4F8] hover:text-[#1B2232]"
                        aria-label="ปิดฟอร์มแก้ไข"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="space-y-1 sm:col-span-6">
                        <label className="text-[11px] font-semibold text-zinc-400">
                          ชื่อศิลปิน
                        </label>
                        <input
                          type="text"
                          value={editDraft.artistName}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              artistName: e.target.value,
                            })
                          }
                          className="clay-inset-pill w-full px-3.5 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-6">
                        <label className="text-[11px] font-semibold text-zinc-400">
                          ผู้จัดงาน / Promoter (ไม่บังคับ)
                        </label>
                        <input
                          type="text"
                          value={editDraft.organizer}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              organizer: e.target.value,
                            })
                          }
                          placeholder="เช่น GMM Show, ชื่อผู้จัดงาน..."
                          className="clay-inset-pill w-full px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <label className="text-[11px] font-semibold text-[#5A647A]">
                          วันที่จัดงาน *
                        </label>
                        <input
                          type="date"
                          value={editDraft.date}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, date: e.target.value })
                          }
                          className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <label className="text-[11px] font-semibold text-[#5A647A]">
                          เวลา
                        </label>
                        <input
                          type="text"
                          value={editDraft.timeText}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              timeText: e.target.value,
                            })
                          }
                          placeholder="เช่น 21:00 น."
                          className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-5">
                        <label className="text-[11px] font-semibold text-[#5A647A]">
                          ชื่อร้าน / สถานที่ *
                        </label>
                        <input
                          type="text"
                          value={editDraft.venueName}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              venueName: e.target.value,
                            })
                          }
                          className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <label className="text-[11px] font-semibold text-[#5A647A]">
                          อำเภอ / เขต
                        </label>
                        <input
                          type="text"
                          value={editDraft.district}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              district: e.target.value,
                            })
                          }
                          className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-4">
                        <label className="text-[11px] font-semibold text-[#5A647A]">
                          จังหวัด *
                        </label>
                        <select
                          value={editDraft.province}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              province: e.target.value,
                            })
                          }
                          className="clay-inset-pill w-full cursor-pointer px-3.5 py-2 text-sm text-[#1B2232] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                        >
                          <option value="">-- เลือกจังหวัด --</option>
                          {THAI_PROVINCES_SORTED.map((p) => (
                            <option key={p.id} value={p.nameTh}>
                              {p.nameTh}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 sm:col-span-12">
                        <label className="text-[11px] font-semibold text-[#5A647A]">
                          หมายเหตุ
                        </label>
                        <input
                          type="text"
                          value={editDraft.notes}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              notes: e.target.value,
                            })
                          }
                          className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <ClayButton
                        variant="neutral"
                        size="sm"
                        onClick={cancelEdit}
                        disabled={isSavingEdit}
                      >
                        ยกเลิก
                      </ClayButton>
                      <ClayButton
                        variant="lime"
                        size="sm"
                        onClick={() => handleSaveEdit(ev.id)}
                        disabled={isSavingEdit}
                      >
                        {isSavingEdit ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            กำลังบันทึก...
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            บันทึกการแก้ไข
                          </>
                        )}
                      </ClayButton>
                    </div>
                  </div>
                )}
              </ClayCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
