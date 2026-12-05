"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type CardFavoriteTargetType = "ARTIST" | "SPECIAL_EVENT";

export interface CardFavoriteItem {
  targetType: CardFavoriteTargetType;
  targetId: string;
}

const STORAGE_KEY = "bemem_card_favorites_v1";
const LEGACY_STORAGE_KEY = "wsa_card_favorites_v1";

function toKey(targetType: CardFavoriteTargetType, targetId: string): string {
  return `${targetType}:${targetId}`;
}

function readLocalFavorites(): CardFavoriteItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CardFavoriteItem =>
        item &&
        typeof item === "object" &&
        (item.targetType === "ARTIST" || item.targetType === "SPECIAL_EVENT") &&
        typeof item.targetId === "string" &&
        item.targetId.length > 0
    );
  } catch {
    return [];
  }
}

function writeLocalFavorites(items: CardFavoriteItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function useCardFavorites() {
  const [items, setItems] = useState<CardFavoriteItem[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const loadFavorites = useCallback(async () => {
    try {
      const res = await fetch("/api/card-favorites", { cache: "no-store" });
      if (!res.ok) throw new Error("fetch failed");
      const data = (await res.json()) as {
        authenticated: boolean;
        items: CardFavoriteItem[];
      };

      if (data.authenticated) {
        setIsAuthenticated(true);
        setItems(data.items ?? []);
      } else {
        setIsAuthenticated(false);
        setItems(readLocalFavorites());
      }
    } catch {
      setIsAuthenticated(false);
      setItems(readLocalFavorites());
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadFavorites();
    const handleAuthChanged = () => {
      loadFavorites();
    };
    window.addEventListener("bemem-auth-changed", handleAuthChanged);
    return () => {
      window.removeEventListener("bemem-auth-changed", handleAuthChanged);
    };
  }, [loadFavorites]);

  const favoriteKeySet = useMemo(
    () => new Set(items.map((item) => toKey(item.targetType, item.targetId))),
    [items]
  );

  const isFavorited = useCallback(
    (targetType: CardFavoriteTargetType, targetId: string) =>
      favoriteKeySet.has(toKey(targetType, targetId)),
    [favoriteKeySet]
  );

  const toggleFavorite = useCallback(
    async (targetType: CardFavoriteTargetType, targetId: string) => {
      const key = toKey(targetType, targetId);
      const alreadyFavorited = items.some(
        (item) => toKey(item.targetType, item.targetId) === key
      );

      const nextItems = alreadyFavorited
        ? items.filter((item) => toKey(item.targetType, item.targetId) !== key)
        : [{ targetType, targetId }, ...items];

      // Optimistic update
      setItems(nextItems);

      if (!isAuthenticated) {
        writeLocalFavorites(nextItems);
        return;
      }

      try {
        const res = await fetch("/api/card-favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetType, targetId }),
        });
        if (!res.ok) {
          // Revert on server failure
          setItems(items);
        }
      } catch {
        setItems(items);
      }
    },
    [isAuthenticated, items]
  );

  return {
    items,
    isLoaded,
    isAuthenticated,
    isFavorited,
    toggleFavorite,
  };
}
