const DAY_MS = 86_400_000;

export function startOfDay(value: number | Date): Date {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function minutesOfDay(value: number): number {
  const date = new Date(value);
  return date.getHours() * 60 + date.getMinutes();
}

/** A timestamp on the local day of `dayMs`, at `minutes` past midnight. */
export function atMinutes(dayMs: number, minutes: number, nextIfPast = false): number {
  const date = startOfDay(new Date(dayMs));
  date.setMinutes(minutes);
  if (nextIfPast && date.getTime() < dayMs) date.setDate(date.getDate() + 1);
  return date.getTime();
}

export function formatClock(value: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(value);
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null) return "—";
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

export function formatDayLabel(value: number): string {
  const date = new Date(value);
  const today = startOfDay(new Date()).getTime();
  const day = startOfDay(date).getTime();
  if (day === today) return "Today";
  if (day === today - DAY_MS) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatDayMonth(value: number): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(value);
}

export function pad2(value: number): string {
  return value.toString().padStart(2, "0");
}

/** Minutes since midnight, wrapped into the day, as HH:MM. */
export function formatMinutes(value: number): string {
  const wrapped = ((value % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(wrapped / 60))}:${pad2(wrapped % 60)}`;
}

export function dayKey(value: number | Date): number {
  return startOfDay(value).getTime();
}

export function todayKey(): number {
  return dayKey(Date.now());
}

export function dateInputValue(value: number): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function addDays(value: number, days: number): number {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** Monday at local midnight of the week containing `value`. */
export function startOfWeek(value: number): number {
  const date = startOfDay(new Date(value));
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.getTime();
}

export function startOfMonth(value: number): number {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
}

export function formatMonthYear(value: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(value);
}

export function formatWeekRange(value: number): string {
  const end = addDays(value, 6);
  const startDate = new Date(value);
  const endDate = new Date(end);
  const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
  if (startDate.getMonth() === endDate.getMonth()) {
    const day = new Intl.DateTimeFormat(undefined, { day: "numeric" }).format(value);
    return `${day} – ${short.format(end)}`;
  }
  return `${short.format(value)} – ${short.format(end)}`;
}

export function formatWeekday(value: number): string {
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(value);
}

/** Time until something, from a millisecond difference. */
export function formatUntil(deltaMs: number): string {
  if (deltaMs <= 0) return "now";
  const totalMinutes = Math.round(deltaMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
