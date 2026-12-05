"use client";

import Link from "next/link";
import { ArrowUpRight, MessageSquareHeart, Sparkles } from "lucide-react";

/**
 * Zone [9] — Lightweight Dark Editorial Entry Card linking to `/reviews`.
 * Intentionally performs ZERO data fetches on the Home Page so `/` stays fast.
 */
export function AfterShowReviewCard() {
  return (
    <section aria-label="After-Show Reviews (Zone 9)" className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-rose-500/18 text-rose-400">
            <MessageSquareHeart className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-base font-extrabold tracking-tight text-white">
            After-Show Reviews
          </h2>
        </div>
        <span className="text-[11px] font-medium text-zinc-500">
          รีวิวหลังเวที
        </span>
      </div>

      <Link
        href="/reviews"
        className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#191620] via-[#141418] to-[#1A1216] p-4 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-white/25"
      >
        {/* Subtle ambient accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gradient-to-br from-[#FF5F1F]/18 via-rose-500/14 to-transparent blur-2xl transition-opacity duration-300 group-hover:opacity-100"
        />

        <div className="relative z-10 min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#FF8C5A]">
            <Sparkles className="h-3 w-3" />
            เช็กรีวิวก่อนกดบัตร • 3 แกนหลัก
          </div>
          <h3 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
            รีวิวหลังเวที (ศิลปิน • ร้าน • ผู้จัด)
          </h3>
          <p className="text-xs leading-relaxed text-zinc-400">
            ดูฟีดแบ็กโชว์สด ระบบเสียง และการจัดการงานที่ผ่านมา พร้อมแชร์รีวิวงานที่เพิ่งจบไป
          </p>
        </div>

        <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white transition-all duration-300 ease-out group-hover:bg-[#FF5F1F] group-hover:border-[#FF5F1F]">
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </Link>
    </section>
  );
}
