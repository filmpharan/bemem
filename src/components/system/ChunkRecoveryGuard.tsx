"use client";

import { useEffect } from "react";

const RECOVERY_KEY = "bemem_chunk_recovery_ts";
const RECOVERY_COOLDOWN_MS = 30_000;

function isStaleChunkError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("chunkloaderror") ||
    lower.includes("loading chunk") ||
    lower.includes("loading css chunk") ||
    lower.includes("failed to fetch dynamically imported module") ||
    lower.includes("importing a module script failed")
  );
}

/**
 * Guards against stale Next.js chunks after a dev/server patch by performing
 * at most ONE recovery reload per 30-second window (prevents infinite reload loops).
 */
export function ChunkRecoveryGuard() {
  useEffect(() => {
    const attemptSingleReload = (reason: string) => {
      if (!isStaleChunkError(reason)) return;
      try {
        const lastRaw = window.sessionStorage.getItem(RECOVERY_KEY);
        const lastTs = lastRaw ? Number(lastRaw) : 0;
        const now = Date.now();
        if (lastTs && now - lastTs < RECOVERY_COOLDOWN_MS) {
          return;
        }
        window.sessionStorage.setItem(RECOVERY_KEY, String(now));
        window.location.reload();
      } catch {
        // Ignore storage restrictions
      }
    };

    const handleError = (event: ErrorEvent) => {
      const msg = event.message || event.error?.message || "";
      attemptSingleReload(msg);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason =
        typeof event.reason === "string"
          ? event.reason
          : event.reason?.message || event.reason?.name || "";
      attemptSingleReload(reason);
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  return null;
}
