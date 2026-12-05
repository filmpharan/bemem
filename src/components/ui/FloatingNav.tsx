"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogIn, LogOut, MapPin, Search, User } from "lucide-react";
import { ConcertAvatar } from "@/components/profile/ConcertAvatar";
import type { SafeUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function FloatingNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SafeUser | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const loadAuthState = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        user: SafeUser | null;
      };
      setUser(data.user ?? null);
    } catch {
      // Ignore transient network errors without triggering reloads
    }
  }, []);

  // Load once on mount and only re-fetch when explicit auth change event fires
  useEffect(() => {
    loadAuthState();
    const handleAuthChanged = () => {
      loadAuthState();
    };
    window.addEventListener("bemem-auth-changed", handleAuthChanged);
    return () => {
      window.removeEventListener("bemem-auth-changed", handleAuthChanged);
    };
  }, [loadAuthState]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      window.dispatchEvent(new Event("bemem-auth-changed"));
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const profileHref = user ? `/u/${user.username}` : "/auth";

  const navItems = [
    {
      href: "/",
      label: "แผนที่",
      icon: MapPin,
      active: pathname === "/",
    },
    {
      href: "/search",
      label: "ค้นหา",
      icon: Search,
      active: pathname === "/search" || pathname.startsWith("/search/"),
    },
    {
      href: profileHref,
      label: "โปรไฟล์",
      icon: User,
      active: pathname === "/auth" || pathname.startsWith("/u/"),
    },
  ];

  return (
    <>
      {/* Zone [1]: TOP HEADER (sticky top-0 z-40 h-14) */}
      <header className="sticky top-0 z-40 h-14 border-b border-white/10 bg-[#09090B]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between px-4 sm:px-6 md:pl-24 md:pr-8">
          {/* Left: Bold Editorial Wordmark + Vivid Orange Pulse Dot */}
          <Link
            href="/"
            className="flex items-center gap-2 text-base font-extrabold tracking-tight text-white transition-opacity hover:opacity-85"
          >
            <span className="clay-dot-lime inline-block h-2.5 w-2.5 rounded-full" />
            <span>BEMEM</span>
          </Link>

          {/* Right: Compact User Pill or Login Button */}
          {user ? (
            <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#16161C] py-1 pl-1.5 pr-2">
              <Link
                href={`/u/${user.username}`}
                title="เปิดโปรไฟล์ของฉัน"
                className="flex items-center gap-2 pr-1"
              >
                <ConcertAvatar
                  displayName={user.displayName}
                  avatarColor={user.avatarColor}
                  size={28}
                />
                <span className="max-w-[110px] truncate text-xs font-semibold text-zinc-100 sm:max-w-[160px]">
                  {user.displayName}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/8 text-zinc-400 transition-colors hover:bg-rose-500/20 hover:text-rose-400 disabled:opacity-50"
              >
                <LogOut className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all",
                pathname === "/auth"
                  ? "clay-nav-active"
                  : "border border-white/12 bg-[#16161C] text-zinc-100 hover:border-white/25 hover:bg-[#1E1E26]"
              )}
            >
              <LogIn className="h-3.5 w-3.5 text-[#FF5F1F]" />
              เข้าสู่ระบบ
            </Link>
          )}
        </div>
      </header>

      {/* Zone [10]: BOTTOM DOCK — Desktop Left Rail */}
      <nav
        aria-label="เมนูนำทางหลัก"
        className="clay-nav-capsule fixed left-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-2.5 rounded-[2rem] p-2 md:flex"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              title={item.label}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200",
                item.active
                  ? "clay-nav-active scale-[1.03]"
                  : "text-zinc-400 hover:bg-white/8 hover:text-white"
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={item.active ? 2.4 : 2} />
              <span className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-full border border-white/12 bg-[#16161C] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Zone [10]: BOTTOM DOCK — Mobile Floating Capsule (fixed bottom-4 z-40) */}
      <nav
        aria-label="เมนูนำทางมือถือ"
        className="clay-nav-capsule fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-2.5 py-2 md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200",
                item.active
                  ? "clay-nav-active"
                  : "text-zinc-400 hover:bg-white/8 hover:text-white"
              )}
            >
              <Icon
                className="h-4 w-4 shrink-0"
                strokeWidth={item.active ? 2.4 : 2}
              />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
