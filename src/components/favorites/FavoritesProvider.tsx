"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { Heart, LogIn, X } from "lucide-react";

interface FavoritesContextValue {
  favoriteIds: Set<string>;
  isFavorited: (eventId: string) => boolean;
  toggleFavorite: (eventId: string) => Promise<boolean | null>;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const [showGuestPrompt, setShowGuestPrompt] = useState(false);

  const loadFavorites = useCallback(async () => {
    try {
      const res = await fetch("/api/favorites", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { favoriteEventIds?: string[] };
      setFavoriteIds(new Set(data.favoriteEventIds ?? []));
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    loadFavorites();
    const handleAuthChanged = () => {
      setShowGuestPrompt(false);
      loadFavorites();
    };
    window.addEventListener("bemem-auth-changed", handleAuthChanged);
    return () => {
      window.removeEventListener("bemem-auth-changed", handleAuthChanged);
    };
  }, [loadFavorites]);

  const isFavorited = useCallback(
    (eventId: string) => favoriteIds.has(eventId),
    [favoriteIds]
  );

  const toggleFavorite = useCallback(
    async (eventId: string): Promise<boolean | null> => {
      const wasFavorited = favoriteIds.has(eventId);
      const nextState = !wasFavorited;

      // Optimistic UI update
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (nextState) {
          next.add(eventId);
        } else {
          next.delete(eventId);
        }
        return next;
      });

      try {
        const res = await fetch("/api/favorites/toggle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId }),
        });

        if (res.status === 401) {
          // Revert optimistic update & show friendly guest prompt
          setFavoriteIds((prev) => {
            const next = new Set(prev);
            if (wasFavorited) {
              next.add(eventId);
            } else {
              next.delete(eventId);
            }
            return next;
          });
          setShowGuestPrompt(true);
          return null;
        }

        if (!res.ok) {
          throw new Error("Toggle favorite failed");
        }

        const data = (await res.json()) as { favorited: boolean };
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (data.favorited) {
            next.add(eventId);
          } else {
            next.delete(eventId);
          }
          return next;
        });

        window.dispatchEvent(
          new CustomEvent("bemem-favorites-changed", {
            detail: { eventId, favorited: data.favorited },
          })
        );

        return data.favorited;
      } catch {
        // Revert optimistic update on failure
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (wasFavorited) {
            next.add(eventId);
          } else {
            next.delete(eventId);
          }
          return next;
        });
        return null;
      }
    },
    [favoriteIds]
  );

  const value = useMemo(
    () => ({ favoriteIds, isFavorited, toggleFavorite }),
    [favoriteIds, isFavorited, toggleFavorite]
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}

      {/* Overlay Layer (z-60) — Dark Editorial Toast for Guests */}
      {showGuestPrompt ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 md:bottom-6"
        >
          <div className="clay-card flex items-center justify-between gap-3 rounded-3xl px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
                <Heart className="h-4 w-4 fill-current" />
              </span>
              <p className="text-xs font-semibold leading-snug text-zinc-100">
                เข้าสู่ระบบเพื่อปักหมุดงานที่อยากไปลงโปรไฟล์
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <Link
                href="/auth"
                onClick={() => setShowGuestPrompt(false)}
                className="clay-button-lime px-3 py-1.5 text-xs"
              >
                <LogIn className="h-3.5 w-3.5" />
                เข้าสู่ระบบ
              </Link>
              <button
                type="button"
                onClick={() => setShowGuestPrompt(false)}
                aria-label="ปิดการแจ้งเตือน"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/10 text-zinc-400 hover:bg-white/15 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    return {
      favoriteIds: new Set<string>(),
      isFavorited: () => false,
      toggleFavorite: async () => null,
    };
  }
  return ctx;
}
