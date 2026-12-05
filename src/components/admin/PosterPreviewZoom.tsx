"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";
import { cn } from "@/lib/utils";

export interface PosterPreviewZoomProps {
  imageUrl: string;
  fileName?: string;
}

const MIN_ZOOM = 100;
const MAX_ZOOM = 275;
const ZOOM_STEP = 25;

export function PosterPreviewZoom({
  imageUrl,
  fileName,
}: PosterPreviewZoomProps) {
  const [zoom, setZoom] = useState(100);
  const [mobileExpanded, setMobileExpanded] = useState(true);

  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP));
  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP));
  const resetZoom = () => setZoom(100);

  return (
    <ClayCard padding="md" className="space-y-4 lg:sticky lg:top-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#1B2232]">โปสเตอร์ต้นฉบับ</p>
          {fileName ? (
            <p className="max-w-[180px] truncate text-xs text-[#647087]">
              {fileName}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Mobile collapse/expand toggle */}
          <ClayButton
            variant="neutral"
            size="sm"
            onClick={() => setMobileExpanded((prev) => !prev)}
            className="px-2.5 py-1.5 lg:hidden"
          >
            {mobileExpanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                ซ่อนรูป
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                ดูรูป
              </>
            )}
          </ClayButton>

          <ClayButton
            variant="neutral"
            size="sm"
            onClick={zoomOut}
            disabled={zoom <= MIN_ZOOM || !mobileExpanded}
            aria-label="ซูมออก"
            className="px-2.5 py-1.5"
          >
            <ZoomOut className="h-4 w-4" />
          </ClayButton>

          <span className="clay-inset-pill min-w-[52px] px-2.5 py-1 text-center text-xs font-bold text-[#1B2232]">
            {zoom}%
          </span>

          <ClayButton
            variant="neutral"
            size="sm"
            onClick={zoomIn}
            disabled={zoom >= MAX_ZOOM || !mobileExpanded}
            aria-label="ซูมเข้า"
            className="px-2.5 py-1.5"
          >
            <ZoomIn className="h-4 w-4" />
          </ClayButton>

          {zoom !== 100 ? (
            <ClayButton
              variant="neutral"
              size="sm"
              onClick={resetZoom}
              aria-label="รีเซ็ตการซูม"
              className="px-2.5 py-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </ClayButton>
          ) : null}
        </div>
      </div>

      {/* Scrollable zoom viewport (collapsible on mobile, always visible on desktop) */}
      <div className={cn(!mobileExpanded && "hidden lg:block")}>
        <div className="max-h-[42vh] overflow-auto rounded-2xl bg-[#ECEFF5] p-3 shadow-inner lg:max-h-[68vh]">
          <div
            className="mx-auto transition-all duration-150"
            style={{ width: `${zoom}%` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="ตัวอย่างโปสเตอร์คอนเสิร์ตสำหรับตรวจสอบข้อมูล"
              className="h-auto w-full rounded-xl object-contain shadow-md"
            />
          </div>
        </div>

        <p className="mt-3 text-center text-xs text-[#647087]">
          ใช้ปุ่ม + / - เพื่อซูมตรวจสอบตัวอักษรขนาดเล็กหรือฟอนต์ไทยบนโปสเตอร์
        </p>
      </div>
    </ClayCard>
  );
}
