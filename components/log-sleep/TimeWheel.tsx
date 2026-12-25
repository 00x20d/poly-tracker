"use client";

import { useEffect, useRef, type UIEvent } from "react";
import { pad2 } from "@/lib/date";
import { cn } from "@/lib/utils";
import { HOUR_VALUES, MINUTE_VALUES } from "./options";

function WheelColumn({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: number[];
  value: number;
  onChange: (value: number) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const scrollingRef = useRef(false);

  useEffect(() => {
    const list = listRef.current;
    if (!list || scrollingRef.current) return;
    const top = 44 * Math.max(0, values.indexOf(value));
    if (Math.abs(list.scrollTop - top) > 1) list.scrollTo({ top, behavior: "auto" });
  }, [value, values]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const commit = (scrollTop: number) => {
    const index = Math.min(Math.max(Math.round(scrollTop / 44), 0), values.length - 1);
    const next = values[index];
    if (next !== value) onChange(next);
  };

  const move = (direction: number) => {
    const index = Math.min(Math.max(values.indexOf(value) + direction, 0), values.length - 1);
    onChange(values[index]);
  };

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    scrollingRef.current = true;
    const list = event.currentTarget;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      scrollingRef.current = false;
      commit(list.scrollTop);
    }, 110);
    commit(list.scrollTop);
  };

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          move(1);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          move(-1);
        }
      }}
      onScroll={handleScroll}
      className="no-scrollbar h-full w-12 snap-y snap-mandatory overflow-y-scroll overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div style={{ height: 44 }} aria-hidden />
      {values.map((option) => {
        const selected = option === value;
        return (
          <div
            key={option}
            role="option"
            aria-selected={selected}
            className={cn(
              "flex snap-center items-center justify-center tabular-nums transition-colors",
              selected ? "text-2xl font-semibold text-foreground" : "text-xl text-muted-foreground/50",
            )}
            style={{ height: 44 }}
          >
            {pad2(option)}
          </div>
        );
      })}
      <div style={{ height: 44 }} aria-hidden />
    </div>
  );
}

function TimeWheel({
  label,
  minutes,
  onChange,
}: {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
}) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = ((minutes % 60) + 60) % 60;

  return (
    <div className="flex items-center gap-0.5" style={{ height: 132 }}>
      <WheelColumn
        label={`${label} hour`}
        values={HOUR_VALUES}
        value={hour}
        onChange={(nextHour) => onChange(60 * nextHour + minute)}
      />
      <span className="text-lg text-muted-foreground" aria-hidden>
        :
      </span>
      <WheelColumn
        label={`${label} minute`}
        values={MINUTE_VALUES}
        value={minute}
        onChange={(nextMinute) => onChange(60 * hour + nextMinute)}
      />
    </div>
  );
}

export function TimeField({
  label,
  minutes,
  onChange,
  caption,
}: {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
  caption: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-muted/30 px-2 pb-1.5 pt-2">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <div className="relative mt-1">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/2 h-11 -translate-y-1/2 rounded-lg bg-muted"
        />
        <div className="relative z-10">
          <TimeWheel label={label} minutes={minutes} onChange={onChange} />
        </div>
      </div>
      <p className="mt-1 text-xs tabular-nums text-muted-foreground">{caption}</p>
    </div>
  );
}
