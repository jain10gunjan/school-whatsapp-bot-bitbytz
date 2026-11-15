import type { Lead } from "@prisma/client";

export const SLOT_TZ = "Asia/Kolkata";

export type CalendarSlot = {
  id: string;
  title: string;
  startsAt: Date;
  timezone: string;
};

/** Local calendar date key YYYY-MM-DD in the slot timezone. */
export function toDateKey(date: Date, timeZone = SLOT_TZ): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function parseDateKey(dateKey: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

/** Start/end of a local IST calendar day as UTC Date bounds. */
export function dayBoundsIst(dateKey: string): { start: Date; end: Date } | null {
  if (!parseDateKey(dateKey)) return null;
  return {
    start: new Date(`${dateKey}T00:00:00+05:30`),
    end: new Date(`${dateKey}T23:59:59.999+05:30`),
  };
}

export function addDaysKey(dateKey: string, days: number): string {
  const bounds = dayBoundsIst(dateKey);
  if (!bounds) return dateKey;
  const d = new Date(bounds.start.getTime() + days * 24 * 60 * 60 * 1000);
  return toDateKey(d);
}

export function startOfWeekKey(dateKey: string): string {
  const bounds = dayBoundsIst(dateKey);
  if (!bounds) return dateKey;
  // IST weekday: 0 Sun … 6 Sat — week starts Monday
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: SLOT_TZ,
    weekday: "short",
  }).format(bounds.start);
  const map: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const offset = map[weekday] ?? 0;
  return addDaysKey(dateKey, -offset);
}

export function formatDayLabel(dateKey: string, _locale?: Lead["locale"] | string): string {
  const bounds = dayBoundsIst(dateKey);
  if (!bounds) return dateKey;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: SLOT_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(bounds.start);
}

export function formatMonthLabel(dateKey: string, _locale?: Lead["locale"] | string): string {
  const bounds = dayBoundsIst(dateKey);
  if (!bounds) return dateKey;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: SLOT_TZ,
    month: "long",
    year: "numeric",
  }).format(bounds.start);
}

export function formatTimeOnly(date: Date, _locale?: Lead["locale"] | string, timeZone = SLOT_TZ): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** Never navigate earlier than the current week (Monday start). */
export function clampToCurrentOrFutureWeek(weekStartKey: string): string {
  const currentWeek = startOfWeekKey(toDateKey(new Date()));
  return weekStartKey < currentWeek ? currentWeek : startOfWeekKey(weekStartKey);
}

export function groupSlotsByDay(slots: CalendarSlot[], timeZone = SLOT_TZ): Map<string, CalendarSlot[]> {
  const map = new Map<string, CalendarSlot[]>();
  for (const slot of slots) {
    const key = toDateKey(slot.startsAt, slot.timezone || timeZone);
    const list = map.get(key) || [];
    list.push(slot);
    map.set(key, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  }
  return map;
}

export function daysInWeek(weekStartKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i));
}

/** Days in the same month as `anchorKey` that have at least one slot. */
export function availableDaysInMonth(
  byDay: Map<string, CalendarSlot[]>,
  anchorKey: string,
): string[] {
  const parsed = parseDateKey(anchorKey);
  if (!parsed) return [];
  const prefix = `${parsed.y}-${String(parsed.m).padStart(2, "0")}-`;
  return [...byDay.keys()].filter((k) => k.startsWith(prefix)).sort();
}
