"use client";

import { useEffect, useState } from "react";
import { OFFLINE_READ_EVENT } from "@/lib/api";

export function useOfflineState(): { offline: boolean; cachedAt: number | null } {
  const [state, setState] = useState<{ offline: boolean; cachedAt: number | null }>({
    offline: false,
    cachedAt: null,
  });

  useEffect(() => {
    const onRead = (event: Event) => {
      const at = (event as CustomEvent<number | null>).detail;
      setState(at === null ? { offline: false, cachedAt: null } : { offline: true, cachedAt: at });
    };
    const onOffline = () =>
      setState((previous) => (previous.offline ? previous : { offline: true, cachedAt: null }));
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

  return state;
}
