"use client";

import { useEffect, useState } from "react";
import { RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";

export interface PosterLightboxProps {
  posterUrl: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

const MIN_ZOOM = 100;
const MAX_ZOOM = 250;
const ZOOM_STEP = 25;

export function PosterLightbox({
  posterUrl,
  title,
  subtitle,
  onClose,
}: PosterLightboxProps) {
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    /* Zone 6: Overlay Layer (z-60) — Full-screen Poster Lightbox */
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`โปสเตอร์คอนเสิร์ต ${title}`}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1B2232]/65 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="clay-card flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[#1B2232] sm:text-lg">
              {title}
            </h3>
            {subtitle ? (
              <p className="truncate text-xs text-[#647087]">{subtitle}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <ClayButton
              variant="neutral"
              size="sm"
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}
              disabled={zoom <= MIN_ZOOM}
              aria-label="ซูมออก"
              className="px-2.5 py-1.5"
            >
              <ZoomOut className="h-4 w-4" />
            </ClayButton>

            <span className="clay-inset-pill min-w-[50px] px-2.5 py-1 text-center text-xs font-bold text-[#1B2232]">
              {zoom}%
            </span>

            <ClayButton
              variant="neutral"
              size="sm"
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}
              disabled={zoom >= MAX_ZOOM}
              aria-label="ซูมเข้า"
              className="px-2.5 py-1.5"
            >
              <ZoomIn className="h-4 w-4" />
            </ClayButton>

            {zoom !== 100 ? (
              <ClayButton
                variant="neutral"
                size="sm"
                onClick={() => setZoom(100)}
                aria-label="รีเซ็ตขนาดภาพ"
                className="px-2.5 py-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </ClayButton>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างโปสเตอร์"
              className="ml-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F2F4F8] text-[#475569] transition-colors hover:bg-[#E4E9F2] hover:text-[#1B2232]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Image Viewport */}
        <div className="min-h-0 flex-1 overflow-auto rounded-2xl bg-[#ECEFF5] p-3 shadow-inner">
          <div
            className="mx-auto transition-all duration-150"
            style={{ width: `${zoom}%` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={posterUrl}
              alt={`โปสเตอร์ต้นฉบับของ ${title}`}
              className="mx-auto max-h-[70vh] w-auto rounded-xl object-contain shadow-md"
              style={zoom > 100 ? { maxHeight: "none", width: "100%" } : undefined}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
