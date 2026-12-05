"use client";

import {
  CheckCircle2,
  Loader2,
  Music2,
  Plus,
  Sparkles,
  Store,
  Trash2,
} from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";
import { THAI_PROVINCES_SORTED } from "@/lib/thai-provinces";
import { cn } from "@/lib/utils";

export interface EditableEventRow {
  rowId: string;
  date: string;
  timeText: string;
  venueName: string;
  district: string;
  province: string;
  notes: string;
  venueStatus: "matched" | "new";
  matchedVenueName?: string | null;
}

export interface EventReviewTableProps {
  artistName: string;
  onArtistNameChange: (value: string) => void;
  rows: EditableEventRow[];
  onUpdateRow: (
    rowId: string,
    field: keyof Omit<EditableEventRow, "rowId" | "venueStatus" | "matchedVenueName">,
    value: string
  ) => void;
  onAddRow: () => void;
  onRemoveRow: (rowId: string) => void;
  onConfirmSave: () => void;
  isSaving: boolean;
  saveError: string | null;
}

export function EventReviewTable({
  artistName,
  onArtistNameChange,
  rows,
  onUpdateRow,
  onAddRow,
  onRemoveRow,
  onConfirmSave,
  isSaving,
  saveError,
}: EventReviewTableProps) {
  const matchedCount = rows.filter((r) => r.venueStatus === "matched").length;
  const newCount = rows.length - matchedCount;

  return (
    <div className="space-y-5">
      {/* Artist Name Card */}
      <ClayCard padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="admin-artist-name"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#1B2232]"
          >
            <Music2 className="h-4 w-4 text-[#78BE0C]" />
            ชื่อศิลปิน / วงดนตรี
          </label>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[#ECFCCB] px-2.5 py-1 font-semibold text-[#3F6212]">
              ร้านเดิม {matchedCount}
            </span>
            <span className="rounded-full bg-[#E0F2FE] px-2.5 py-1 font-semibold text-[#0369A1]">
              ร้านใหม่ {newCount}
            </span>
          </div>
        </div>

        <input
          id="admin-artist-name"
          type="text"
          value={artistName}
          onChange={(e) => onArtistNameChange(e.target.value)}
          placeholder="ระบุชื่อศิลปิน เช่น Three Man Down, Bodyslam..."
          className="clay-inset-pill w-full px-4 py-3 text-base font-bold text-[#1B2232] placeholder:font-normal placeholder:text-[#8A94A8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
        />
      </ClayCard>

      {/* Extracted Events Editable List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#1B2232]">
            ตรวจสอบตารางคอนเสิร์ต ({rows.length} รายการ)
          </h2>

          <ClayButton
            variant="neutral"
            size="sm"
            onClick={onAddRow}
            disabled={isSaving}
          >
            <Plus className="h-4 w-4 text-[#65A30D]" />
            เพิ่มรายการ
          </ClayButton>
        </div>

        {rows.length === 0 ? (
          <ClayCard padding="lg" className="text-center">
            <p className="text-sm font-semibold text-[#5A647A]">
              ยังไม่มีรายการคอนเสิร์ต กดปุ่ม &ldquo;+ เพิ่มรายการ&rdquo; เพื่อเพิ่มด้วยตนเอง
            </p>
          </ClayCard>
        ) : (
          <div className="space-y-4">
            {rows.map((row, index) => {
              const isMatched = row.venueStatus === "matched";

              return (
                <ClayCard
                  key={row.rowId}
                  padding="md"
                  className="space-y-3.5"
                >
                  {/* Row Header: Number + Venue Match Badge + Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="clay-nav-active inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold">
                        {index + 1}
                      </span>

                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                          isMatched
                            ? "bg-[#ECFCCB] text-[#3F6212]"
                            : "bg-[#E0F2FE] text-[#0369A1]"
                        )}
                      >
                        {isMatched ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            เชื่อมกับร้านเดิมในระบบ
                          </>
                        ) : (
                          <>
                            <Store className="h-3.5 w-3.5" />
                            สร้างร้านใหม่
                          </>
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveRow(row.rowId)}
                      disabled={isSaving}
                      aria-label={`ลบรายการที่ ${index + 1}`}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FEF2F2] px-3 py-1 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบแถว
                    </button>
                  </div>

                  {/* Form Fields Grid */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    {/* Date */}
                    <div className="space-y-1 sm:col-span-5">
                      <label className="text-[11px] font-semibold text-[#5A647A]">
                        วันที่จัดงาน *
                      </label>
                      <input
                        type="date"
                        value={row.date}
                        onChange={(e) =>
                          onUpdateRow(row.rowId, "date", e.target.value)
                        }
                        className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                      />
                    </div>

                    {/* Time */}
                    <div className="space-y-1 sm:col-span-3">
                      <label className="text-[11px] font-semibold text-[#5A647A]">
                        เวลา
                      </label>
                      <input
                        type="text"
                        value={row.timeText}
                        onChange={(e) =>
                          onUpdateRow(row.rowId, "timeText", e.target.value)
                        }
                        placeholder="เช่น 21:00 น."
                        className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                      />
                    </div>

                    {/* Province (77 Provinces) */}
                    <div className="space-y-1 sm:col-span-4">
                      <label className="text-[11px] font-semibold text-[#5A647A]">
                        จังหวัด *
                      </label>
                      <select
                        value={row.province}
                        onChange={(e) =>
                          onUpdateRow(row.rowId, "province", e.target.value)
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

                    {/* Venue Name */}
                    <div className="space-y-1 sm:col-span-7">
                      <label className="text-[11px] font-semibold text-[#5A647A]">
                        ชื่อร้าน / สถานที่จัดงาน *
                      </label>
                      <input
                        type="text"
                        value={row.venueName}
                        onChange={(e) =>
                          onUpdateRow(row.rowId, "venueName", e.target.value)
                        }
                        placeholder="เช่น ร้าน Warm Up Cafe"
                        className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                      />
                    </div>

                    {/* District */}
                    <div className="space-y-1 sm:col-span-5">
                      <label className="text-[11px] font-semibold text-[#5A647A]">
                        อำเภอ / เขต
                      </label>
                      <input
                        type="text"
                        value={row.district}
                        onChange={(e) =>
                          onUpdateRow(row.rowId, "district", e.target.value)
                        }
                        placeholder="เช่น อำเภอเมืองเชียงใหม่"
                        className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                      />
                    </div>

                    {/* Notes */}
                    <div className="space-y-1 sm:col-span-12">
                      <label className="text-[11px] font-semibold text-[#5A647A]">
                        หมายเหตุเพิ่มเติม
                      </label>
                      <input
                        type="text"
                        value={row.notes}
                        onChange={(e) =>
                          onUpdateRow(row.rowId, "notes", e.target.value)
                        }
                        placeholder="เช่น เปิดประตู 19:00 น., บัตรหน้างาน 300 บาท"
                        className="clay-inset-pill w-full px-3.5 py-2 text-sm text-[#1B2232] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
                      />
                    </div>
                  </div>
                </ClayCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Save Error Banner */}
      {saveError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#B91C1C]"
        >
          {saveError}
        </div>
      ) : null}

      {/* Confirm Save Action */}
      <ClayCard padding="md" className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#1B2232]">
            ตรวจสอบข้อมูลครบถ้วนแล้วใช่ไหม?
          </p>
          <p className="text-xs text-[#647087]">
            ระบบจะบันทึกลงฐานข้อมูล SQLite และแสดงผลบนแผนที่ประเทศไทยทันที
          </p>
        </div>

        <ClayButton
          variant="lime"
          size="lg"
          onClick={onConfirmSave}
          disabled={isSaving || rows.length === 0}
          className="w-full sm:w-auto"
        >
          {isSaving ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              กำลังบันทึกลงฐานข้อมูล...
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              ยืนยันลงแผนที่ ({rows.length} งาน)
            </>
          )}
        </ClayButton>
      </ClayCard>
    </div>
  );
}
