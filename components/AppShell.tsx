"use client";

import { useState } from "react";
import { SignOutButton } from "@freebuff/auth/react";
import { Activity, History as HistoryIcon, LogOut, Moon, Settings as SettingsIcon } from "lucide-react";
import Today from "./Today";
import { History } from "./History";
import { Insights } from "./Insights";
import { Settings } from "./Settings";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/utils";

type TabId = "today" | "history" | "insights" | "settings";

const TABS: { id: TabId; label: string; Icon: typeof Moon }[] = [
  { id: "today", label: "Today", Icon: Moon },
  { id: "history", label: "History", Icon: HistoryIcon },
  { id: "insights", label: "Insights", Icon: Activity },
  { id: "settings", label: "Settings", Icon: SettingsIcon },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AppShell({ displayName = "Local", hosted = false }: { displayName?: string; hosted?: boolean }) {
  const [tab, setTab] = useState<TabId>("today");
  const [historyDay, setHistoryDay] = useState<string | null>(null);

  const go = (next: TabId) => {
    if (next === "history") setHistoryDay(null);
    setTab(next);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-3 px-4 sm:px-6 lg:max-w-5xl">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2a2160] to-[#5b4bd6] shadow-sm ring-1 ring-white/10">
              <Moon className="size-[18px] text-[#f6f1e4]" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold leading-tight tracking-tight">
                Intervals
              </span>
              <span className="hidden text-[11px] leading-tight text-muted-foreground sm:block">
                polyphasic sleep tracker
              </span>
            </span>
          </div>

          <nav
            aria-label="Sections"
            className="hidden items-center gap-0.5 rounded-full border border-border bg-muted/60 p-1 md:flex"
          >
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={tab === id ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm transition-colors",
                  tab === id
                    ? "bg-card font-medium text-foreground shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <span
              title={hosted ? `Signed in as ${displayName}` : `Local mode · ${displayName}`}
              aria-label={hosted ? `Signed in as ${displayName}` : `Local mode, ${displayName}`}
              className="grid size-8 place-items-center rounded-full bg-primary/12 text-[11px] font-semibold uppercase text-primary ring-1 ring-border"
            >
              {initials(displayName)}
            </span>
            {hosted && (
              <SignOutButton
                returnTo="/"
                className="grid size-8 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className="sr-only">Sign out</span>
                <LogOut className="size-4" aria-hidden />
              </SignOutButton>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-12 lg:max-w-5xl">
        {tab === "today" && <Today />}
        {tab === "history" && (
          <div className="space-y-6">
            <header>
              <h1 className="text-[15px] font-semibold uppercase tracking-[0.14em]">History</h1>
            </header>
            <History key={historyDay ?? "all-days"} focusDay={historyDay} />
          </div>
        )}
        {tab === "insights" && (
          <div className="space-y-6">
            <header>
              <h1 className="text-[15px] font-semibold uppercase tracking-[0.14em]">Insights</h1>
            </header>
            <Insights
              onOpenDay={(dayStartMs) => {
                const date = new Date(dayStartMs);
                const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
                setHistoryDay(key);
                setTab("history");
              }}
            />
          </div>
        )}
        {tab === "settings" && <Settings hosted={hosted} displayName={displayName} />}
      </main>

      <nav
        aria-label="Sections"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/90 backdrop-blur-xl md:hidden"
      >
        <ul className="mx-auto grid max-w-3xl grid-cols-4 px-2">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => go(id)}
                  aria-current={active ? "page" : undefined}
                  className="flex min-h-14 w-full flex-col items-center gap-1 pb-1.5 pt-2"
                >
                  <span
                    className={cn(
                      "grid h-7 w-12 place-items-center rounded-full transition-colors",
                      active ? "bg-primary/12 text-primary" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-[19px]" aria-hidden />
                  </span>
                  <span
                    className={cn(
                      "text-[11px] leading-none",
                      active ? "font-medium text-primary" : "text-muted-foreground",
                    )}
                  >
                    {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export default AppShell;
