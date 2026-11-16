import { addDaysKey, toDateKey, dayBoundsIst, SLOT_TZ } from "@/lib/bot/calendar";
import { DEMO_TIME_SLOTS } from "@/lib/bot/actions";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { mapDemoSlot } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";
import { config } from "@/lib/config";

const DATE_RANGE_DAYS = 7;

/** Next N days starting from tomorrow (IST). */
export function upcomingDateKeys(days = DATE_RANGE_DAYS): string[] {
  const today = toDateKey(new Date(), SLOT_TZ);
  const keys: string[] = [];
  for (let i = 1; i <= days; i += 1) {
    keys.push(addDaysKey(today, i));
  }
  return keys;
}

export function formatDateRowTitle(dateKey: string): string {
  const bounds = dayBoundsIst(dateKey);
  if (!bounds) return dateKey;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: SLOT_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(bounds.start);
}

export function formatDateLong(dateKey: string): string {
  const bounds = dayBoundsIst(dateKey);
  if (!bounds) return dateKey;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: SLOT_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(bounds.start);
}

function slotStartsAt(dateKey: string, hour: number, minute: number): Date {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${dateKey}T${hh}:${mm}:00+05:30`);
}

/**
 * Find or create a DemoSlot for the chosen date + fixed time (IST).
 */
export async function findOrCreateSlotForChoice(dateKey: string, hhmm: string) {
  const spec = DEMO_TIME_SLOTS.find((s) => s.hhmm === hhmm);
  if (!spec) throw new Error("INVALID_TIMESLOT");

  const startsAt = slotStartsAt(dateKey, spec.hour, spec.minute);
  if (startsAt <= new Date()) throw new Error("SLOT_STARTED");

  const windowStart = new Date(startsAt.getTime() - 30 * 60 * 1000).toISOString();
  const windowEnd = new Date(startsAt.getTime() + 30 * 60 * 1000).toISOString();

  const { data: existing } = await supabase
    .from(T.DemoSlot)
    .select("*")
    .eq("isActive", true)
    .gte("startsAt", windowStart)
    .lte("startsAt", windowEnd)
    .order("startsAt", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing) return mapDemoSlot(existing as Record<string, unknown>);

  const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from(T.DemoSlot)
    .insert({
      id: newId(),
      title: `Live Demo — ${spec.label}`,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      capacity: 1,
      heldCount: 0,
      paidCount: 0,
      joinUrl: config.demoJoinUrl || null,
      isActive: true,
      timezone: SLOT_TZ,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "slot_create_failed");
  return mapDemoSlot(data as Record<string, unknown>);
}

export { DATE_RANGE_DAYS };
