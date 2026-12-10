// Days are ISO strings (YYYY-MM-DD) and times are minutes since midnight, both in Budapest
// wall-clock time: the database stores the same wall-clock values, so nothing is converted.
const DAY_MS = 86_400_000;
const TIME_ZONE = "Europe/Budapest";
export const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export type Now = { today: string; minutes: number };

export function todayISO(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(now);
}

export function budapestNow(now: Date = new Date()): Now {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { today: todayISO(now), minutes: read("hour") * 60 + read("minute") };
}

function toUTC(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, days: number): string {
  return new Date(toUTC(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(iso: string): number {
  const day = new Date(toUTC(iso)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function weekStart(iso: string): string {
  return addDays(iso, 1 - isoWeekday(iso));
}

export function weekDays(iso: string): string[] {
  const start = weekStart(iso);
  return [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(start, offset));
}

function format(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("hu-HU", { timeZone: "UTC", ...options }).format(
    new Date(toUTC(iso)),
  );
}

/** 2026. december 10., csütörtök */
export function formatDayLong(iso: string): string {
  return format(iso, { year: "numeric", month: "long", day: "numeric", weekday: "long" });
}

/** 2026. dec. 10. */
export function formatDay(iso: string): string {
  return format(iso, { year: "numeric", month: "short", day: "numeric" });
}

export function weekdayShort(iso: string): string {
  return format(iso, { weekday: "short" });
}

export function monthDay(iso: string): string {
  return format(iso, { month: "short", day: "numeric" });
}

export function formatDateTime(value: string | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("hu-HU", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/** "08:30" or "08:30:00" -> 510 */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** 510 -> "08:30" */
export function fromMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${start.slice(0, 5)}–${end.slice(0, 5)}`;
}

/** For the date picker, which works with local Date objects. */
export function isoToLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function localDateToISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
