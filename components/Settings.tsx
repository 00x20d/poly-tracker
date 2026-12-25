"use client";

import { Heading } from "./settings/Heading";
import { ImportAndDelete } from "./settings/ImportAndDelete";
import { ScheduleEditor } from "./settings/ScheduleEditor";

export function Settings({
  hosted = false,
  displayName = "Local",
}: {
  hosted?: boolean;
  displayName?: string;
}) {
  return (
    <div className="space-y-6">
      <Heading label="Settings" />
      <ScheduleEditor />

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Export</h2>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">Your data</p>
            <p className="text-xs text-muted-foreground">CSV · JSON</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <a
              href="/api/export?format=csv"
              download
              className="grid h-9 place-items-center rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
            >
              CSV
            </a>
            <a
              href="/api/export?format=json"
              download
              className="grid h-9 place-items-center rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
            >
              JSON
            </a>
          </div>
        </div>
      </section>

      <ImportAndDelete />

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Account</p>
          <p className="truncate text-xs text-muted-foreground">
            {hosted ? `Signed in as ${displayName}` : "Local mode — no sign-in required"}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          {hosted ? "Signed in with Freebuff" : "Local mode"}
        </span>
      </div>
    </div>
  );
}

export default Settings;
