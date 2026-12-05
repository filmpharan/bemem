"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  LogIn,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";
import { ClayCard } from "@/components/ui/ClayCard";
import { cn } from "@/lib/utils";

type AuthMode = "login" | "register";

const AVATAR_COLORS = [
  { hex: "#A3E635", label: "Lime" },
  { hex: "#38BDF8", label: "Sky" },
  { hex: "#FB7185", label: "Coral" },
  { hex: "#A78BFA", label: "Lavender" },
  { hex: "#FBBF24", label: "Amber" },
  { hex: "#34D399", label: "Mint" },
];

export function AuthFormCard() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [avatarColor, setAvatarColor] = useState("#A3E635");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { username, password }
          : { username, displayName, password, avatarColor };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        user?: { displayName: string };
        error?: string;
      };

      if (!res.ok) {
        throw new Error(
          data.error ||
            (mode === "login"
              ? "ไม่สามารถเข้าสู่ระบบได้"
              : "ไม่สามารถสมัครสมาชิกได้")
        );
      }

      window.dispatchEvent(new Event("bemem-auth-changed"));
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const avatarInitial =
    (displayName.trim() || username.trim() || "W").charAt(0).toUpperCase();

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <ClayCard padding="lg" className="relative overflow-hidden space-y-6">
        <span
          aria-hidden="true"
          className="clay-dot-lime pointer-events-none absolute right-6 top-6 h-3.5 w-3.5 rounded-full"
        />
        <span
          aria-hidden="true"
          className="clay-dot-lavender pointer-events-none absolute right-14 top-10 h-2.5 w-2.5 rounded-full"
        />

        {/* Header */}
        <div className="text-center">
          <div
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl text-2xl font-bold text-[#162404] shadow-md transition-colors duration-200"
            style={{ backgroundColor: avatarColor }}
          >
            {avatarInitial}
          </div>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#F2F9E4] px-3 py-1 text-[11px] font-semibold text-[#4D7C0F]">
            <Sparkles className="h-3 w-3" />
            BEMEM Member
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1B2232]">
            {mode === "login" ? "เข้าสู่ระบบสมาชิก" : "สมัครสมาชิกใหม่"}
          </h1>
          <p className="mt-1 text-xs text-[#5A647A]">
            {mode === "login"
              ? "ยินดีต้อนรับกลับสู่แผนที่คอนเสิร์ตทั่วไทย"
              : "สร้างบัญชีเพื่อเตรียมเก็บรายการโปรดและแชร์ตารางทัวร์ของคุณ"}
          </p>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          className="clay-inset-pill grid grid-cols-2 gap-1.5 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-all",
              mode === "login"
                ? "clay-nav-active"
                : "text-[#5A647A] hover:text-[#1B2232]"
            )}
          >
            <LogIn className="h-3.5 w-3.5" />
            เข้าสู่ระบบ
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-all",
              mode === "register"
                ? "clay-nav-active"
                : "text-[#5A647A] hover:text-[#1B2232]"
            )}
          >
            <UserPlus className="h-3.5 w-3.5" />
            สมัครสมาชิก
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="auth-username"
              className="text-xs font-semibold text-[#5A647A]"
            >
              ชื่อผู้ใช้ (Username)
            </label>
            <input
              id="auth-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="เช่น soundfan_th (a-z, 0-9, _)"
              autoComplete="username"
              required
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-[#1B2232] placeholder:text-[#8A94A8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
            />
          </div>

          {mode === "register" ? (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-display-name"
                className="text-xs font-semibold text-[#5A647A]"
              >
                ชื่อที่แสดง (Display Name)
              </label>
              <input
                id="auth-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="เช่น มิวสิคเลิฟเวอร์"
                required
                className="clay-inset-pill w-full px-4 py-2.5 text-sm text-[#1B2232] placeholder:text-[#8A94A8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="text-xs font-semibold text-[#5A647A]"
            >
              รหัสผ่าน (Password)
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === "register"
                  ? "อย่างน้อย 6 ตัวอักษร"
                  : "กรอกรหัสผ่านของคุณ"
              }
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              className="clay-inset-pill w-full px-4 py-2.5 text-sm text-[#1B2232] placeholder:text-[#8A94A8] focus:outline-none focus:ring-2 focus:ring-[#9EE617]"
            />
          </div>

          {mode === "register" ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#5A647A]">
                เลือกสีโปรไฟล์ Clay Avatar
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {AVATAR_COLORS.map((c) => {
                  const selected = avatarColor === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setAvatarColor(c.hex)}
                      aria-label={`เลือกสี ${c.label}`}
                      aria-pressed={selected}
                      className={cn(
                        "flex h-9 w-9 cursor-pointer items-center justify-center rounded-full shadow-sm transition-transform hover:scale-110",
                        selected &&
                          "ring-2 ring-[#1B2232] ring-offset-2 ring-offset-[#F8F9FA]"
                      )}
                      style={{ backgroundColor: c.hex }}
                    >
                      {selected ? (
                        <Check className="h-4 w-4 text-[#162404]" strokeWidth={3} />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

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
                {mode === "login"
                  ? "กำลังเข้าสู่ระบบ..."
                  : "กำลังสร้างบัญชี..."}
              </>
            ) : mode === "login" ? (
              <>
                <LogIn className="h-4 w-4" />
                เข้าสู่ระบบ
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                สมัครสมาชิก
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
