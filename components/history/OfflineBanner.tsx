"use client";

import { WifiOff } from "lucide-react";
import { useOfflineState } from "./useOfflineState";

export function OfflineBanner() {
  const { offline, cachedAt } = useOfflineState();
  if (!offline) return null;

  const time =
    cachedAt === null
      ? null
      : new Date(cachedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <WifiOff className="size-3.5 shrink-0" aria-hidden />
      {time
        ? `Offline — showing what was synced at ${time}.`
        : "Offline — new saves stay on this device until you're back."}
    </p>
  );
}
