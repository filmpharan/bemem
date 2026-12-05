"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  ListChecks,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { AdminLockGate } from "@/components/admin/AdminLockGate";
import { ArtistCoverManager } from "@/components/admin/ArtistCoverManager";
import { EventManagerPanel } from "@/components/admin/EventManagerPanel";
import { SpecialEventManager } from "@/components/admin/SpecialEventManager";
import {
  EventReviewTable,
  type EditableEventRow,
} from "@/components/admin/EventReviewTable";
import { PosterPreviewZoom } from "@/components/admin/PosterPreviewZoom";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";
import { cn } from "@/lib/utils";

type AdminTab = "scanner" | "manage" | "covers" | "special-events";
type WorkspaceStage = "upload" | "review" | "success";

interface ScanApiEvent {
  date: string;
  timeText: string;
  venueName: string;
  district: string;
  province: string;
  notes: string;
  venueStatus: "matched" | "new";
  matchedVenue: {
    id: string;
    name: string;
    district: string;
    province: string;
  } | null;
}

interface ScanApiResponse {
  artistName: string;
  posterUrl?: string;
  events: ScanApiEvent[];
  error?: string;
}

interface SaveApiResponse {
  createdCount: number;
  artistName: string;
  error?: string;
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

function makeRowId(): string {
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface PosterScannerWorkspaceProps {
  initialUnlocked?: boolean;
}

export function PosterScannerWorkspace({
  initialUnlocked = false,
}: PosterScannerWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isUnlocked, setIsUnlocked] = useState(initialUnlocked);
  const [isLocking, setIsLocking] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("scanner");
  const [stage, setStage] = useState<WorkspaceStage>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [scannedPosterUrl, setScannedPosterUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [artistName, setArtistName] = useState("");
  const [rows, setRows] = useState<EditableEventRow[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedSummary, setSavedSummary] = useState<{
    createdCount: number;
    artistName: string;
  } | null>(null);

  // Revoke object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleSelectFile = (incoming: File | null | undefined) => {
    if (!incoming) return;
    setScanError(null);

    if (!ACCEPTED_TYPES.includes(incoming.type)) {
      setScanError("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP เท่านั้น");
      return;
    }

    if (incoming.size > MAX_SIZE_BYTES) {
      setScanError("ขนาดไฟล์รูปภาพต้องไม่เกิน 10MB");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setFile(incoming);
    setPreviewUrl(URL.createObjectURL(incoming));
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const droppedFile = event.dataTransfer.files?.[0];
    handleSelectFile(droppedFile);
  };

  const handleScanPoster = async () => {
    if (!file) {
      setScanError("กรุณาเลือกรูปโปสเตอร์คอนเสิร์ตก่อนเริ่มสแกน");
      return;
    }

    setIsScanning(true);
    setScanError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/scan-poster", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as ScanApiResponse;

      if (!res.ok) {
        if (res.status === 401) {
          setIsUnlocked(false);
        }
        throw new Error(
          data.error || "ไม่สามารถสแกนโปสเตอร์ได้ กรุณาลองใหม่อีกครั้ง"
        );
      }

      setArtistName(data.artistName || "");
      setScannedPosterUrl(data.posterUrl ?? null);
      setRows(
        (data.events ?? []).map((ev) => ({
          rowId: makeRowId(),
          date: ev.date || "",
          timeText: ev.timeText || "",
          venueName: ev.venueName || "",
          district: ev.district || "",
          province: ev.province || "",
          notes: ev.notes || "",
          venueStatus: ev.venueStatus === "matched" ? "matched" : "new",
          matchedVenueName: ev.matchedVenue?.name ?? null,
        }))
      );
      setSaveError(null);
      setStage("review");
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : "เกิดข้อผิดพลาดในการเชื่อมต่อ Gemini AI"
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleUpdateRow = (
    rowId: string,
    field: keyof Omit<
      EditableEventRow,
      "rowId" | "venueStatus" | "matchedVenueName"
    >,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        return {
          ...row,
          [field]: value,
        };
      })
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        rowId: makeRowId(),
        date: "",
        timeText: "",
        venueName: "",
        district: "",
        province: "",
        notes: "",
        venueStatus: "new",
        matchedVenueName: null,
      },
    ]);
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => prev.filter((row) => row.rowId !== rowId));
  };

  const handleConfirmSave = async () => {
    setSaveError(null);

    if (!artistName.trim()) {
      setSaveError("กรุณาระบุชื่อศิลปินก่อนยืนยันลงแผนที่");
      return;
    }

    if (rows.length === 0) {
      setSaveError("กรุณาเพิ่มรายการคอนเสิร์ตอย่างน้อย 1 งาน");
      return;
    }

    setIsSaving(true);

    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          artistName: artistName.trim(),
          posterUrl: scannedPosterUrl,
          events: rows.map((row) => ({
            date: row.date,
            timeText: row.timeText,
            venueName: row.venueName,
            district: row.district,
            province: row.province,
            notes: row.notes,
          })),
        }),
      });

      const data = (await res.json()) as SaveApiResponse;

      if (!res.ok) {
        throw new Error(
          data.error || "ไม่สามารถบันทึกข้อมูลได้ กรุณาตรวจสอบข้อมูลในแต่ละแถว"
        );
      }

      setSavedSummary({
        createdCount: data.createdCount,
        artistName: data.artistName,
      });
      setStage("success");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึกข้อมูล"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAll = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setFile(null);
    setPreviewUrl("");
    setScannedPosterUrl(null);
    setArtistName("");
    setRows([]);
    setScanError(null);
    setSaveError(null);
    setSavedSummary(null);
    setStage("upload");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleLockAdmin = async () => {
    setIsLocking(true);
    try {
      await fetch("/api/admin/lock", { method: "POST" });
      window.dispatchEvent(new Event("bemem-auth-changed"));
      setIsUnlocked(false);
    } finally {
      setIsLocking(false);
    }
  };

  if (!isUnlocked) {
    return <AdminLockGate onUnlocked={() => setIsUnlocked(true)} />;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <ClayCard padding="lg" className="relative overflow-hidden">
        <span
          aria-hidden="true"
          className="clay-dot-lime pointer-events-none absolute right-6 top-6 h-3.5 w-3.5 rounded-full"
        />
        <span
          aria-hidden="true"
          className="clay-dot-coral pointer-events-none absolute right-14 top-10 h-2.5 w-2.5 rounded-full"
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5F1F]/18 px-3.5 py-1 text-xs font-semibold text-[#FF8C5A]">
              <Sparkles className="h-3.5 w-3.5" />
              AI Poster Scanner • Gemini 3.5 Flash Lite
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              อัปโหลดและสแกนโปสเตอร์คอนเสิร์ต
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
              อัปโหลดรูปโปสเตอร์ตารางทัวร์ศิลปิน ให้ AI อ่านวันที่ เวลา
              ชื่อร้าน และจังหวัดอัตโนมัติ จากนั้นตรวจสอบแก้ไขแบบ Split View
              ก่อนยืนยันลงแผนที่
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "scanner" && stage === "review" ? (
              <ClayButton
                variant="neutral"
                size="sm"
                onClick={() => setStage("upload")}
                disabled={isSaving}
              >
                <ArrowLeft className="h-4 w-4" />
                เปลี่ยนรูปโปสเตอร์
              </ClayButton>
            ) : null}

            <ClayButton
              variant="neutral"
              size="sm"
              onClick={handleLockAdmin}
              disabled={isLocking}
            >
              <Lock className="h-3.5 w-3.5 text-[#DC2626]" />
              ล็อกหน้าแอดมิน
            </ClayButton>
          </div>
        </div>

        {/* 3D Claymorphism Tab Switcher */}
        <div
          role="tablist"
          aria-label="โหมดจัดการหลังบ้าน"
          className="clay-inset-pill mt-6 inline-flex w-full flex-wrap gap-1.5 p-1.5 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "scanner"}
            onClick={() => setActiveTab("scanner")}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 sm:flex-none sm:text-sm",
              activeTab === "scanner"
                ? "clay-nav-active"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <Upload className="h-4 w-4 shrink-0" />
            อัปโหลด &amp; สแกนโปสเตอร์
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "manage"}
            onClick={() => setActiveTab("manage")}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 sm:flex-none sm:text-sm",
              activeTab === "manage"
                ? "clay-nav-active"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <ListChecks className="h-4 w-4 shrink-0" />
            จัดการตารางงานทั้งหมด
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "covers"}
            onClick={() => setActiveTab("covers")}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 sm:flex-none sm:text-sm",
              activeTab === "covers"
                ? "clay-nav-active"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <ImagePlus className="h-4 w-4 shrink-0" />
            จัดการปกศิลปิน
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "special-events"}
            onClick={() => setActiveTab("special-events")}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 sm:flex-none sm:text-sm",
              activeTab === "special-events"
                ? "clay-nav-active"
                : "text-zinc-400 hover:text-white"
            )}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            จัดการ Event
          </button>
        </div>
      </ClayCard>

      {/* TAB 2: Manage Saved Concerts */}
      {activeTab === "manage" ? <EventManagerPanel /> : null}

      {/* TAB 3: Manage Artist Cover Images */}
      {activeTab === "covers" ? <ArtistCoverManager /> : null}

      {/* TAB 4: Manage Multi-Day / Multi-Band Special Events */}
      {activeTab === "special-events" ? <SpecialEventManager /> : null}

      {/* TAB 1: STEP A: Upload Card */}
      {activeTab === "scanner" && stage === "upload" ? (
        <ClayCard padding="lg" className="mx-auto max-w-3xl space-y-6">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleSelectFile(e.target.files?.[0])}
          />

          {!previewUrl ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                "flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition-all duration-200",
                isDragging
                  ? "border-[#84CC16] bg-[#F2F9E4]"
                  : "border-[#CBD5E1] bg-[#F4F6FA] hover:border-[#9EE617] hover:bg-[#F8FBEF]"
              )}
            >
              <div className="clay-nav-active mb-4 flex h-16 w-16 items-center justify-center rounded-3xl">
                <ImagePlus className="h-8 w-8 text-[#162404]" />
              </div>
              <p className="text-base font-bold text-[#1B2232]">
                ลากไฟล์โปสเตอร์มาวางที่นี่ หรือคลิกเพื่อเลือกรูปภาพ
              </p>
              <p className="mt-1.5 text-xs text-[#647087]">
                รองรับไฟล์ JPG, PNG, WEBP ขนาดไม่เกิน 10MB
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="relative overflow-hidden rounded-3xl bg-[#ECEFF5] p-4 shadow-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="ตัวอย่างรูปโปสเตอร์คอนเสิร์ตที่อัปโหลด"
                  className="mx-auto max-h-[420px] w-auto rounded-2xl object-contain shadow-md"
                />

                {/* Tactile Clay Loading Overlay while scanning */}
                {isScanning ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F2F4F8]/88 p-6 text-center backdrop-blur-xs">
                    <ClayCard
                      padding="lg"
                      className="flex max-w-sm flex-col items-center gap-3"
                    >
                      <div className="clay-nav-active flex h-14 w-14 items-center justify-center rounded-2xl">
                        <Loader2 className="h-7 w-7 animate-spin text-[#162404]" />
                      </div>
                      <p className="text-base font-bold text-[#1B2232]">
                        กำลังอ่านโปสเตอร์และจับคู่สถานที่...
                      </p>
                      <p className="text-xs text-[#647087]">
                        Gemini AI กำลังแยกวันที่ ชื่อร้าน และตรวจสอบร้านเดิมใน
                        SQLite
                      </p>
                    </ClayCard>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#647087]">
                  <p className="font-semibold text-[#1B2232]">{file?.name}</p>
                  {file ? (
                    <p>{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <ClayButton
                    variant="neutral"
                    size="md"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isScanning}
                  >
                    <RefreshCw className="h-4 w-4" />
                    เปลี่ยนรูป
                  </ClayButton>

                  <ClayButton
                    variant="lime"
                    size="lg"
                    onClick={handleScanPoster}
                    disabled={isScanning}
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        กำลังสแกน...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-5 w-5" />
                        สแกนตารางคอนเสิร์ตด้วย AI
                      </>
                    )}
                  </ClayButton>
                </div>
              </div>
            </div>
          )}

          {/* Clear Thai Error Banner */}
          {scanError ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
              <div className="space-y-1">
                <p className="font-bold">ไม่สามารถสแกนโปสเตอร์ได้</p>
                <p className="text-xs leading-relaxed text-[#B91C1C]">
                  {scanError}
                </p>
              </div>
            </div>
          ) : null}
        </ClayCard>
      ) : null}

      {/* STEP B: Split View Human-in-the-loop Review */}
      {activeTab === "scanner" && stage === "review" && previewUrl ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <PosterPreviewZoom imageUrl={previewUrl} fileName={file?.name} />
          </div>

          <div className="lg:col-span-7">
            <EventReviewTable
              artistName={artistName}
              onArtistNameChange={setArtistName}
              rows={rows}
              onUpdateRow={handleUpdateRow}
              onAddRow={handleAddRow}
              onRemoveRow={handleRemoveRow}
              onConfirmSave={handleConfirmSave}
              isSaving={isSaving}
              saveError={saveError}
            />
          </div>
        </div>
      ) : null}

      {/* STEP C: Success Confirmation */}
      {activeTab === "scanner" && stage === "success" && savedSummary ? (
        <ClayCard
          padding="lg"
          className="mx-auto max-w-2xl text-center"
        >
          <div className="clay-nav-active mx-auto flex h-18 w-18 items-center justify-center rounded-3xl">
            <CheckCircle2 className="h-9 w-9 text-[#162404]" strokeWidth={2.3} />
          </div>

          <h2 className="mt-5 text-2xl font-bold text-[#1B2232] sm:text-3xl">
            บันทึกตารางคอนเสิร์ตเรียบร้อยแล้ว!
          </h2>
          <p className="mt-2 text-sm text-[#5A647A] sm:text-base">
            เพิ่มงานคอนเสิร์ตของ{" "}
            <span className="font-bold text-[#1B2232]">
              {savedSummary.artistName}
            </span>{" "}
            จำนวน{" "}
            <span className="font-bold text-[#4D7C0F]">
              {savedSummary.createdCount} งาน
            </span>{" "}
            ลงฐานข้อมูล SQLite และอัปเดตบนแผนที่ประเทศไทยแล้ว
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/?q=${encodeURIComponent(savedSummary.artistName)}`}
              className="clay-button-lime px-6 py-3 text-sm"
            >
              <MapPin className="h-4 w-4" />
              ดูบนแผนที่คอนเสิร์ต
            </Link>

            <ClayButton
              variant="neutral"
              size="lg"
              onClick={handleResetAll}
            >
              <Upload className="h-4 w-4" />
              อัปโหลดโปสเตอร์ใบต่อไป
            </ClayButton>
          </div>
        </ClayCard>
      ) : null}
    </div>
  );
}
