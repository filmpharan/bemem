"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { useFavorites } from "@/components/favorites/FavoritesProvider";
import { cn } from "@/lib/utils";

export interface FavoriteButtonProps {
  eventId: string;
  size?: "sm" | "md";
  showLabel?: boolean;
  onToggled?: (favorited: boolean) => void;
  className?: string;
}

export function FavoriteButton({
  eventId,
  size = "sm",
  showLabel = false,
  onToggled,
  className,
}: FavoriteButtonProps) {
  const { isFavorited, toggleFavorite } = useFavorites();
  const [bouncing, setBouncing] = useState(false);

  const active = isFavorited(eventId);

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 260);
    const result = await toggleFavorite(eventId);
    if (result !== null) {
      onToggled?.(result);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={active ? "นำออกจากงานที่อยากไป" : "บันทึกเป็นงานที่อยากไป"}
      aria-pressed={active}
      title={active ? "บันทึกแล้ว" : "ปักหมุดงานที่อยากไป"}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full font-semibold transition-all duration-150 active:scale-90",
        size === "sm"
          ? showLabel
            ? "px-3 py-1.5 text-xs"
            : "h-9 w-9"
          : showLabel
            ? "px-4 py-2 text-xs sm:text-sm"
            : "h-10 w-10",
        active
          ? "bg-gradient-to-br from-[#FB7185] to-[#F43F5E] text-white shadow-[0_6px_14px_rgba(244,63,94,0.34),inset_2px_2px_5px_rgba(255,228,230,0.6)] hover:brightness-105"
          : "clay-inset-pill text-[#647087] hover:text-[#F43F5E]",
        bouncing && "scale-120",
        className
      )}
    >
      <Heart
        className={cn(
          size === "sm" ? "h-4 w-4" : "h-4.5 w-4.5",
          active && "fill-current"
        )}
        strokeWidth={2.2}
      />
      {showLabel ? <span>{active ? "บันทึกแล้ว" : "อยากไป"}</span> : null}
    </button>
  );
}
