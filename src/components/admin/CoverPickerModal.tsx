"use client";

import { useEffect, useState } from "react";
import { Images, Loader2, X } from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";

interface UploadedCoverItem {
  url: string;
  folder: "artist-covers" | "event-covers";
  filename: string;
  updatedAt: number;
}

export interface CoverPickerModalProps {
  open: boolean;
  targetName: string;
  onSelect: (coverUrl: string) => void;
  onClose: () => void;
}

export function CoverPickerModal({
  open,
  targetName,
  onSelect,
  onClose,
}: CoverPickerModalProps) {
  const [covers, setCovers] = useState<UploadedCoverItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setIsLoading(true);
    fetch("/api/uploads/covers", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { covers: [] }))
      .then((data: { covers?: UploadedCoverItem[] }) => {
        if (active) setCovers(data.covers ?? []);
      })
      .catch(() => {
        if (active) setCovers([]);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`เลือกภาพปกสำหรับ ${targetName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl border border-white/12 bg-[#141418] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF5F1F]/20 text-[#FF5F1F]">
              <Images className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-white">
                เลือกจากภาพปกที่เคยอัปโหลด
              </h3>
              <p className="text-xs text-zinc-400">
                สำหรับ: <strong className="text-zinc-200">{targetName}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/8 text-zinc-400 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#FF5F1F]" />
          </div>
        ) : covers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/12 bg-[#0F0F13] px-4 py-10 text-center text-xs text-zinc-400">
            ยังไม่มีภาพปกที่เคยอัปโหลดในระบบ กดปุ่ม &ldquo;อัปโหลดภาพปก&rdquo;
            เพื่อเพิ่มภาพแรกได้เลยครับ
          </div>
        ) : (
          <div className="grid max-h-[55vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
            {covers.map((item) => (
              <button
                key={item.url}
                type="button"
                onClick={() => onSelect(item.url)}
                className="group relative aspect-[4/5] cursor-pointer overflow-hidden rounded-2xl border border-white/12 bg-[#0F0F13] transition-all hover:scale-[1.02] hover:border-[#FF5F1F]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.filename}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-black/70 px-1.5 py-1 text-[9px] font-semibold text-zinc-200 opacity-0 transition-opacity group-hover:opacity-100">
                  เลือกภาพนี้
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <ClayButton variant="neutral" size="sm" onClick={onClose}>
            ปิด
          </ClayButton>
        </div>
      </div>
    </div>
  );
}
