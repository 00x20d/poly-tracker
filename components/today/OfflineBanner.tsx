"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { OFFLINE_READ_EVENT } from "@/lib/api";

export function OfflineBanner() {
  const [state, setState] = useState<{ offline: boolean; cachedAt: number | null }>({
    offline: false,
    cachedAt: null,
  });

  useEffect(() => {
    const onRead = (event: Event) => {
      const detail = (event as CustomEvent<number | null>).detail;
      setState(detail === null ? { offline: false, cachedAt: null } : { offline: true, cachedAt: detail });
    };
    const onOffline = () => setState((previous) => (previous.offline ? previous : { offline: true, cachedAt: null }));
    const onOnline = () => setState({ offline: false, cachedAt: null });

    window.addEventListener(OFFLINE_READ_EVENT, onRead);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    if (navigator.onLine === false) onOffline();
    return () => {
      window.removeEventListener(OFFLINE_READ_EVENT, onRead);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  if (!state.offline) return null;

  const syncedAt =
    state.cachedAt === null
      ? null
      : new Date(state.cachedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <WifiOff className="size-3.5 shrink-0" aria-hidden />
      {syncedAt
        ? `Offline — showing what was synced at ${syncedAt}.`
        : "Offline — new saves stay on this device until you're back."}
    </p>
  );
}
