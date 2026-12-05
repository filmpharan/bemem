"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, KeyRound, Loader2, Lock } from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";

export interface AdminLockGateProps {
  onUnlocked: () => void;
}

export function AdminLockGate({ onUnlocked }: AdminLockGateProps) {
  const [passcode, setPasscode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!passcode.trim()) {
      setError("กรุณากรอกรหัสผ่านแอดมินก่อนปลดล็อก");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/admin/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });

      const data = (await res.json()) as { unlocked?: boolean; error?: string };

      if (!res.ok || !data.unlocked) {
        throw new Error(data.error || "รหัสผ่านแอดมินไม่ถูกต้อง");
      }

      window.dispatchEvent(new Event("bemem-auth-changed"));
      onUnlocked();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถปลดล็อกได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <ClayCard padding="lg" className="relative overflow-hidden space-y-6">
        <span
          aria-hidden="true"
          className="clay-dot-lime pointer-events-none absolute right-6 top-6 h-3.5 w-3.5 rounded-full"
        />
        <span
          aria-hidden="true"
          className="clay-dot-coral pointer-events-none absolute right-14 top-9 h-2.5 w-2.5 rounded-full"
        />

        <div className="text-center">
          <div className="clay-nav-active mx-auto flex h-16 w-16 items-center justify-center rounded-3xl">
            <Lock className="h-7 w-7 text-[#162404]" strokeWidth={2.3} />
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#1B2232]">
            หน้าจัดการแอดมินถูกล็อกไว้
          </h1>
          <p className="mt-1.5 text-sm text-[#5A647A]">
            กรุณากรอกรหัสผ่านแอดมิน (Admin Passcode)
            เพื่อปลดล็อกระบบสแกนโปสเตอร์และจัดการตารางคอนเสิร์ต
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-passcode-input"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A647A]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#78BE0C]" />
              รหัสผ่านแอดมิน
            </label>
            <input
              id="admin-passcode-input"
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="กรอกรหัสผ่านแอดมิน..."
              autoComplete="current-password"
              className="clay-inset-pill w-full px-4 py-3 text-sm text-[#1B2232] placeholder:text-[#8A94A8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-red-200 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <ClayButton
            type="submit"
            variant="lime"
            size="lg"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังตรวจสอบรหัสผ่าน...
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                ปลดล็อกหน้าแอดมิน
              </>
            )}
          </ClayButton>
        </form>

        <div className="pt-1 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A647A] transition-colors hover:text-[#1B2232]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับสู่แผนที่คอนเสิร์ต
          </Link>
        </div>
      </ClayCard>
    </div>
  );
}
