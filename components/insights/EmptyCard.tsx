"use client";

import type { Activity } from "lucide-react";

export function EmptyCard({
  Icon,
  title,
  body,
}: {
  Icon: typeof Activity;
  title: string;
  body?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-4 text-sm font-medium">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>}
    </div>
  );
}
