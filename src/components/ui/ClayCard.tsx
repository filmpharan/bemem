import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ClayCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: "none" | "sm" | "md" | "lg";
}

const PADDING_MAP = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-7 sm:p-8",
} as const;

export function ClayCard({
  children,
  className,
  padding = "md",
  ...props
}: ClayCardProps) {
  return (
    <div
      className={cn("clay-card", PADDING_MAP[padding], className)}
      {...props}
    >
      {children}
    </div>
  );
}
