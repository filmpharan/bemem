"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ImagePlus,
  Images,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CoverPickerModal } from "@/components/admin/CoverPickerModal";
import { getPosterGradient } from "@/components/events/PortraitCardFrame";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";
import {
  flattenDailyLineup,
  getEventDurationDays,
  parseLineupList,
  type DailyLineupEntry,
  type SpecialEventDTO,
} from "@/lib/special-events-query";
import { THAI_PROVINCES_SORTED } from "@/lib/thai-provinces";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_COVER_BYTES = 5 * 1024 * 1024;

interface EditableDayRow {
  id: string;
  date: string;
  label: string;
  bandsText: string;
}

function makeDayId(): string {
  return `day-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function toDateInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function SpecialEventManager() {
  const [events, setEvents] = useState<SpecialEventDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pickerEvent, setPickerEvent] = useState<SpecialEventDTO | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // AI Scanner state
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanText, setScanText] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const scanFileInputRef = useRef<HTMLInputElement | null>(null);

  // Create / Edit form state
  const [statusFilter, setStatusFilter] = useState<"upcoming" | "past" | "all">("upcoming");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState(getTodayDateString());
  const [endDate, setEndDate] = useState(getTodayDateString());
  const [venueName, setVenueName] = useState("");
  const [district, setDistrict] = useState("");
  const [province, setProvince] = useState("กรุงเทพมหานคร");
  const [organizer, setOrganizer] = useState("");
  const [latInput, setLatInput] = useState("");
  const [lngInput, setLngInput] = useState("");
  const [lineup, setLineup] = useState("");
  const [dayRows, setDayRows] = useState<EditableDayRow[]>([]);
  const [description, setDescription] = useState("");

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/special-events?scope=all", { cache: "no-store" });
      if (!res.ok) throw new Error("ไม่สามารถโหลดรายการ Event ได้");
      const data = (await res.json()) as { events: SpecialEventDTO[] };
      setEvents(data.events ?? []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล"
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setStartDate(getTodayDateString());
    setEndDate(getTodayDateString());
    setVenueName("");
    setDistrict("");
    setProvince("กรุงเทพมหานคร");
    setOrganizer("");
    setLatInput("");
    setLngInput("");
    setLineup("");
    setDayRows([]);
    setDescription("");
  };

  const handleStartEdit = (ev: SpecialEventDTO) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingId(ev.id);
    setTitle(ev.title);
    setStartDate(toDateInputValue(ev.startDate));
    setEndDate(toDateInputValue(ev.endDate));
    setVenueName(ev.venueName);
    setDistrict(ev.district);
    setProvince(ev.province);
    setOrganizer(ev.organizer ?? "");
    setLatInput(ev.lat !== null ? String(ev.lat) : "");
    setLngInput(ev.lng !== null ? String(ev.lng) : "");
    setLineup(ev.lineup);
    setDayRows(
      ev.dailyLineup.map((d) => ({
        id: makeDayId(),
        date: d.date,
        label: d.label,
        bandsText: d.bands.join(", "),
      }))
    );
    setDescription(ev.description);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAiScan = async () => {
    if (!scanFile && !scanText.trim()) {
      setErrorMessage("กรุณาเลือกรูปโปสเตอร์ Event หรือวางข้อความไลน์อัปก่อนสแกน");
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsScanning(true);

    try {
      let res: Response;
      if (scanFile) {
        const formData = new FormData();
        formData.append("file", scanFile);
        if (scanText.trim()) formData.append("text", scanText.trim());
        res = await fetch("/api/special-events/scan", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/special-events/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: scanText.trim() }),
        });
      }

      const data = (await res.json()) as {
        extracted?: {
          title: string;
          startDate: string;
          endDate: string;
          venueName: string;
          district: string;
          province: string;
          lat: number | null;
          lng: number | null;
          description: string;
          dailyLineup: DailyLineupEntry[];
          lineup: string;
        };
        error?: string;
      };

      if (!res.ok || !data.extracted) {
        throw new Error(data.error || "สแกนข้อมูล Event ไม่สำเร็จ");
      }

      const ex = data.extracted;
      if (ex.title) setTitle(ex.title);
      if (ex.startDate) setStartDate(ex.startDate);
      if (ex.endDate) setEndDate(ex.endDate);
      if (ex.venueName) setVenueName(ex.venueName);
      setDistrict(ex.district || "");
      if (ex.province) setProvince(ex.province);
      setLatInput(ex.lat !== null ? String(ex.lat) : "");
      setLngInput(ex.lng !== null ? String(ex.lng) : "");
      setDescription(ex.description || "");
      setLineup(ex.lineup || "");
      setDayRows(
        ex.dailyLineup.map((d, idx) => ({
          id: makeDayId(),
          date: d.date || ex.startDate || "",
          label: d.label || `Day ${idx + 1}`,
          bandsText: d.bands.join(", "),
        }))
      );

      setSuccessMessage(
        `AI แยกไลน์อัปสำเร็จ (${ex.dailyLineup.length} วัน) กรุณาตรวจสอบข้อมูลและพิกัดก่อนกดบันทึก`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างสแกน AI"
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleAddDayRow = () => {
    setDayRows((prev) => [
      ...prev,
      {
        id: makeDayId(),
        date: startDate || getTodayDateString(),
        label: `Day ${prev.length + 1}`,
        bandsText: "",
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const dailyLineup: DailyLineupEntry[] = dayRows
        .map((row) => ({
          date: row.date.trim(),
          label: row.label.trim(),
          bands: parseLineupList(row.bandsText),
        }))
        .filter((d) => d.date || d.label || d.bands.length > 0);

      const combinedLineup =
        lineup.trim() || flattenDailyLineup(dailyLineup);

      const payload = {
        title,
        startDate: `${startDate}T11:00:00.000Z`,
        endDate: `${endDate}T11:00:00.000Z`,
        venueName,
        district,
        province,
        organizer,
        lat: latInput.trim() ? Number(latInput.trim()) : null,
        lng: lngInput.trim() ? Number(lngInput.trim()) : null,
        lineup: combinedLineup,
        dailyLineup,
        description,
      };

      const url = editingId
        ? `/api/special-events/${editingId}`
        : "/api/special-events";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        event?: SpecialEventDTO;
        error?: string;
      };

      if (!res.ok || !data.event) {
        throw new Error(data.error || "บันทึก Event ไม่สำเร็จ");
      }

      if (editingId) {
        setEvents((prev) =>
          prev.map((item) => (item.id === editingId ? data.event! : item))
        );
        setSuccessMessage(`แก้ไขงาน "${data.event.title}" เรียบร้อยแล้ว`);
      } else {
        setEvents((prev) => [...prev, data.event!]);
        setSuccessMessage(`เพิ่มงาน "${data.event.title}" เรียบร้อยแล้ว`);
      }
      resetForm();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึก"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (ev: SpecialEventDTO) => {
    if (!window.confirm(`ต้องการลบงาน "${ev.title}" ใช่หรือไม่?`)) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyId(ev.id);

    try {
      const res = await fetch(`/api/special-events/${ev.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "ลบ Event ไม่สำเร็จ");

      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      if (editingId === ev.id) resetForm();
      setSuccessMessage(`ลบงาน "${ev.title}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ไม่สามารถลบ Event ได้"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadCover = async (ev: SpecialEventDTO, file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrorMessage("รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP เท่านั้น");
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setErrorMessage("ขนาดไฟล์ต้องไม่เกิน 5MB");
      return;
    }

    setBusyId(ev.id);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/special-events/${ev.id}/cover`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        event?: SpecialEventDTO;
        error?: string;
      };
      if (!res.ok || !data.event) {
        throw new Error(data.error || "อัปโหลดภาพปกไม่สำเร็จ");
      }

      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? data.event! : item))
      );
      setSuccessMessage(`อัปเดตภาพปกของ "${ev.title}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ไม่สามารถอัปโหลดภาพปกได้"
      );
    } finally {
      setBusyId(null);
      const input = fileInputRefs.current[ev.id];
      if (input) input.value = "";
    }
  };

  const handlePickExistingCover = async (
    ev: SpecialEventDTO,
    coverUrl: string
  ) => {
    setPickerEvent(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyId(ev.id);

    try {
      const res = await fetch(`/api/special-events/${ev.id}/cover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverImageUrl: coverUrl }),
      });
      const data = (await res.json()) as {
        event?: SpecialEventDTO;
        error?: string;
      };
      if (!res.ok || !data.event) {
        throw new Error(data.error || "เลือกภาพปกไม่สำเร็จ");
      }

      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? data.event! : item))
      );
      setSuccessMessage(`กำหนดภาพปกให้ "${ev.title}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ไม่สามารถกำหนดภาพปกได้"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleClearCover = async (ev: SpecialEventDTO) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyId(ev.id);

    try {
      const res = await fetch(`/api/special-events/${ev.id}/cover`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        event?: SpecialEventDTO;
        error?: string;
      };
      if (!res.ok || !data.event) {
        throw new Error(data.error || "ล้างภาพปกไม่สำเร็จ");
      }

      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? data.event! : item))
      );
      setSuccessMessage(
        `รีเซ็ต "${ev.title}" กลับเป็น Gradient Poster เรียบร้อยแล้ว`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ไม่สามารถล้างภาพปกได้"
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Event Lineup & Geo Pin Scanner */}
      <ClayCard padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5F1F]/18 px-3 py-0.5 text-[11px] font-bold text-[#FF8C5A]">
              <Sparkles className="h-3 w-3" />
              AI Event Lineup &amp; Map Pin Extractor
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold text-white">
              สแกนโปสเตอร์หรือวางข้อความตาราง Event ด้วย AI
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              AI จะแยกศิลปินตามแต่ละวัน (Day 1, Day 2, ...) พร้อมสถานที่ จังหวัด และพิกัดปักหมุดบนแผนที่ให้อัตโนมัติ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-zinc-300">
              อัปโหลดรูปโปสเตอร์เทศกาล / Event (ไม่บังคับ)
            </label>
            <input
              ref={scanFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setScanFile(e.target.files?.[0] ?? null)}
            />
            <div className="flex items-center gap-2">
              <ClayButton
                variant="neutral"
                size="sm"
                onClick={() => scanFileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                {scanFile ? "เปลี่ยนรูปโปสเตอร์" : "เลือกรูปโปสเตอร์"}
              </ClayButton>
              {scanFile ? (
                <span className="truncate text-xs text-zinc-300">
                  {scanFile.name}
                </span>
              ) : (
                <span className="text-xs text-zinc-500">ยังไม่ได้เลือกไฟล์</span>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-zinc-300">
              หรือวางข้อความรายละเอียด / ตารางวงแต่ละวัน
            </label>
            <textarea
              rows={2}
              value={scanText}
              onChange={(e) => setScanText(e.target.value)}
              placeholder="เช่น Day 1 (12 ธ.ค.): Bodyslam, Polycat | Day 2 (13 ธ.ค.): Tilly Birds, Three Man Down @ อิมแพ็ค เมืองทองธานี..."
              className="clay-inset-pill w-full rounded-2xl px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <ClayButton
            variant="lime"
            size="sm"
            onClick={handleAiScan}
            disabled={isScanning}
          >
            {isScanning ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {isScanning
              ? "AI กำลังแยกไลน์อัปและหาพิกัด..."
              : "AI แยกไลน์อัปตามวัน & ปักหมุดแผนที่"}
          </ClayButton>
        </div>
      </ClayCard>

      {/* Create / Edit Event Form */}
      <ClayCard padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              {editingId
                ? "แก้ไขข้อมูล Event"
                : "ฟอร์มบันทึก Event (ตรวจสอบและปรับแต่งก่อนบันทึก)"}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              แสดงใน Zone [5] Event, ปักหมุดบนแผนที่ Zone [4] และขึ้นใน Zone [3] TOP CARD FAVORITE
            </p>
          </div>
          {editingId ? (
            <ClayButton variant="neutral" size="sm" onClick={resetForm}>
              <X className="h-3.5 w-3.5" />
              ยกเลิกการแก้ไข
            </ClayButton>
          ) : null}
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

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              ชื่องาน Event *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น Bangkok Soundwave Fest 2026"
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              วันเริ่มต้น *
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              วันสิ้นสุด *
            </label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              สถานที่จัดงาน *
            </label>
            <input
              type="text"
              required
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="เช่น อิมแพ็ค ริมทะเลสาบ เมืองทองธานี"
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              เขต / อำเภอ
            </label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="เช่น ปากเกร็ด, เขตปทุมวัน"
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              จังหวัด *
            </label>
            <select
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className="clay-inset-pill w-full cursor-pointer px-4 py-2.5 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            >
              {THAI_PROVINCES_SORTED.map((p) => (
                <option key={p.id} value={p.nameTh} className="bg-[#141418]">
                  {p.nameTh}
                </option>
              ))}
            </select>
          </div>

          {/* Map Pin Coordinates */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">
                Latitude (ปักหมุดแผนที่)
              </label>
              <input
                type="number"
                step="any"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                placeholder="13.7563"
                className="clay-inset-pill w-full px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">
                Longitude (ปักหมุดแผนที่)
              </label>
              <input
                type="number"
                step="any"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                placeholder="100.5018"
                className="clay-inset-pill w-full px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
              />
            </div>
          </div>

          {/* Day-by-Day Lineup Builder */}
          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0E0E12] p-3.5 sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-white">
                  ไลน์อัปแยกตามวันแสดง (Day-by-Day Lineup)
                </h3>
                <p className="text-[11px] text-zinc-500">
                  ระบุศิลปิน/วงในแต่ละวัน คั่นด้วยลูกน้ำ (,)
                </p>
              </div>
              <ClayButton
                type="button"
                variant="neutral"
                size="sm"
                onClick={handleAddDayRow}
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มวัน
              </ClayButton>
            </div>

            {dayRows.length === 0 ? (
              <p className="text-xs text-zinc-500">
                ยังไม่ได้แยกตามวัน — กด &ldquo;เพิ่มวัน&rdquo; หรือใช้ AI สแกนด้านบนได้เลย
              </p>
            ) : (
              <div className="space-y-2.5">
                {dayRows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-white/8 bg-[#141418] p-2.5 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        setDayRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id
                              ? { ...r, label: e.target.value }
                              : r
                          )
                        )
                      }
                      placeholder={`Day ${idx + 1}`}
                      className="clay-inset-pill px-3 py-1.5 text-xs text-zinc-100 sm:col-span-2"
                    />
                    <input
                      type="date"
                      value={row.date}
                      onChange={(e) =>
                        setDayRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, date: e.target.value } : r
                          )
                        )
                      }
                      className="clay-inset-pill px-3 py-1.5 text-xs text-zinc-100 sm:col-span-3"
                    />
                    <input
                      type="text"
                      value={row.bandsText}
                      onChange={(e) =>
                        setDayRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id
                              ? { ...r, bandsText: e.target.value }
                              : r
                          )
                        )
                      }
                      placeholder="Bodyslam, Polycat, Three Man Down..."
                      className="clay-inset-pill px-3 py-1.5 text-xs text-zinc-100 sm:col-span-6"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDayRows((prev) =>
                          prev.filter((r) => r.id !== row.id)
                        )
                      }
                      aria-label="ลบวันแสดงนี้"
                      className="flex items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 py-1.5 text-rose-400 hover:bg-rose-500/20 sm:col-span-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              รายชื่อศิลปินรวม (หากเว้นว่าง ระบบจะรวมจากตารางแต่ละวันให้อัตโนมัติ)
            </label>
            <textarea
              rows={2}
              value={lineup}
              onChange={(e) => setLineup(e.target.value)}
              placeholder="Bodyslam, Tilly Birds, Three Man Down, Polycat"
              className="clay-inset-pill w-full rounded-2xl px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              ผู้จัดงาน / ผู้จัดเทศกาล (ไม่บังคับ)
            </label>
            <input
              type="text"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="เช่น GMM Show, Cat Radio, ลานเบียร์..."
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-zinc-300">
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="รายละเอียดไฮไลต์ของงาน เวที หรือบรรยากาศ..."
              className="clay-inset-pill w-full rounded-2xl px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5F1F]"
            />
          </div>

          <div className="flex justify-end gap-2 sm:col-span-2">
            <ClayButton
              type="submit"
              variant="lime"
              size="md"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editingId ? "บันทึกการแก้ไข" : "สร้าง Event ใหม่"}
            </ClayButton>
          </div>
        </form>
      </ClayCard>

      {/* Saved Special Events Grid */}
      <ClayCard padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold text-white">
              รายการ Event ทั้งหมด ({events.length})
            </h3>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "upcoming", label: "กำลังจะมาถึง" },
                  { id: "past", label: "จบแล้ว" },
                  { id: "all", label: "ทั้งหมด" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={
                    statusFilter === tab.id
                      ? "clay-nav-active cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold"
                      : "cursor-pointer rounded-full border border-white/10 bg-[#18181F] px-3 py-1 text-[11px] font-semibold text-zinc-400 hover:text-white"
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <ClayButton
            variant="neutral"
            size="sm"
            onClick={loadEvents}
            disabled={isLoading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            รีเฟรช
          </ClayButton>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-3xl bg-white/5"
              />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/12 bg-[#0F0F13] py-10 text-center text-sm text-zinc-500">
            ยังไม่มีข้อมูล Event ในระบบ
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events
              .filter((ev) => {
                const nowBkk = new Date(Date.now() + 7 * 60 * 60 * 1000);
                const startTodayMs =
                  Date.UTC(
                    nowBkk.getUTCFullYear(),
                    nowBkk.getUTCMonth(),
                    nowBkk.getUTCDate(),
                    0,
                    0,
                    0
                  ) -
                  7 * 60 * 60 * 1000;
                const isPast = new Date(ev.endDate).getTime() < startTodayMs;
                if (statusFilter === "upcoming" && isPast) return false;
                if (statusFilter === "past" && !isPast) return false;
                return true;
              })
              .map((ev) => {
              const isBusy = busyId === ev.id;
              const days = getEventDurationDays(ev.startDate, ev.endDate);
              const bands = parseLineupList(ev.lineup);
              const hasCover = Boolean(ev.coverImageUrl);
              const hasPin = ev.lat !== null && ev.lng !== null;
              const nowBkk = new Date(Date.now() + 7 * 60 * 60 * 1000);
              const startTodayMs =
                Date.UTC(
                  nowBkk.getUTCFullYear(),
                  nowBkk.getUTCMonth(),
                  nowBkk.getUTCDate(),
                  0,
                  0,
                  0
                ) -
                7 * 60 * 60 * 1000;
              const isPast = new Date(ev.endDate).getTime() < startTodayMs;

              return (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between gap-3 rounded-3xl border border-white/10 bg-[#101015] p-4"
                >
                  <div className="flex gap-3">
                    <div className="relative h-[116px] w-[88px] shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#16161C]">
                      <span className="absolute right-1 top-1 z-10 rounded-full bg-black/65 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                        {days} วัน
                      </span>

                      {hasCover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ev.coverImageUrl!}
                          alt={ev.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          style={{ background: getPosterGradient(ev.title) }}
                          className="relative flex h-full w-full flex-col justify-end p-2"
                        >
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                          <span className="relative z-10 line-clamp-3 text-[10px] font-extrabold leading-tight text-white">
                            {ev.title}
                          </span>
                        </div>
                      )}

                      {isBusy ? (
                        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-xs">
                          <Loader2 className="h-5 w-5 animate-spin text-[#FF5F1F]" />
                        </div>
                      ) : null}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="line-clamp-2 text-sm font-extrabold text-white">
                        {ev.title}
                      </h4>
                      <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                        <Calendar className="h-3 w-3 shrink-0 text-[#FF5F1F]" />
                        <span className="truncate">
                          {toDateInputValue(ev.startDate)} →{" "}
                          {toDateInputValue(ev.endDate)}
                        </span>
                      </p>
                      <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                        <MapPin className="h-3 w-3 shrink-0 text-cyan-400" />
                        <span className="truncate">
                          {ev.venueName} ({ev.province})
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {isPast ? (
                          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-zinc-400">
                            จบแล้ว
                          </span>
                        ) : null}
                        <span className="rounded-full bg-violet-500/18 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                          {bands.length} วง
                          {ev.dailyLineup.length > 0
                            ? ` • ${ev.dailyLineup.length} วันแยกแล้ว`
                            : ""}
                        </span>
                        {hasPin ? (
                          <span className="rounded-full bg-cyan-500/18 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                            ปักหมุดพิกัดแล้ว
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <input
                    ref={(el) => {
                      fileInputRefs.current[ev.id] = el;
                    }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleUploadCover(ev, file);
                    }}
                  />

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <ClayButton
                      variant="lime"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => fileInputRefs.current[ev.id]?.click()}
                      className="flex-1 px-2.5 py-1.5 text-[11px]"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {hasCover ? "เปลี่ยนปก" : "อัปโหลดปก"}
                    </ClayButton>

                    <ClayButton
                      variant="neutral"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setPickerEvent(ev)}
                      className="px-2.5 py-1.5 text-[11px]"
                      title="เลือกจากคลังปก"
                    >
                      <Images className="h-3.5 w-3.5" />
                    </ClayButton>

                    {hasCover ? (
                      <ClayButton
                        variant="neutral"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleClearCover(ev)}
                        className="px-2.5 py-1.5 text-[11px]"
                      >
                        รีเซ็ตปก
                      </ClayButton>
                    ) : null}

                    <ClayButton
                      variant="neutral"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStartEdit(ev)}
                      className="px-2.5 py-1.5 text-[11px]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </ClayButton>

                    <ClayButton
                      variant="neutral"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleDelete(ev)}
                      className="border-rose-500/30 px-2.5 py-1.5 text-[11px] text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ClayButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ClayCard>

      <CoverPickerModal
        open={Boolean(pickerEvent)}
        targetName={pickerEvent?.title ?? ""}
        onSelect={(url) => {
          if (pickerEvent) handlePickExistingCover(pickerEvent, url);
        }}
        onClose={() => setPickerEvent(null)}
      />
    </div>
  );
}
