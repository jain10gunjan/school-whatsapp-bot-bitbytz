import type { BusRouteRow, SchoolSeat, VisitSlotRow } from "@/lib/db/types";
import { mapBusRoute, mapSchoolSeat, mapVisitSlotRow } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";
import type { SeatRow } from "@/lib/bot/school/data";
import { DEFAULT_SEATS, BUS_ROUTES, AREA_ROWS } from "@/lib/bot/school/data";

export async function listSchoolSeats(): Promise<SchoolSeat[]> {
  const { data, error } = await supabase.from(T.SchoolSeat).select("*").order("classKey");
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map(mapSchoolSeat);
}

export async function seatsAsBotRows(): Promise<SeatRow[]> {
  try {
    const rows = await listSchoolSeats();
    if (!rows.length) return DEFAULT_SEATS;
    return rows.map((r) => ({
      class_key: r.classKey,
      hinglish: r.labelHinglish,
      en: r.labelEn,
      total_seats: r.totalSeats,
      filled_seats: r.filledSeats,
      seats_left: Math.max(0, r.totalSeats - r.filledSeats),
      waitlist_open: r.waitlistOpen,
    }));
  } catch {
    return DEFAULT_SEATS;
  }
}

export async function upsertSchoolSeat(input: {
  classKey: string;
  labelHinglish: string;
  labelEn: string;
  totalSeats: number;
  filledSeats: number;
  waitlistOpen: boolean;
}): Promise<SchoolSeat> {
  const now = new Date().toISOString();
  const { data: existing } = await supabase
    .from(T.SchoolSeat)
    .select("id")
    .eq("classKey", input.classKey)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from(T.SchoolSeat)
      .update({
        labelHinglish: input.labelHinglish,
        labelEn: input.labelEn,
        totalSeats: input.totalSeats,
        filledSeats: input.filledSeats,
        waitlistOpen: input.waitlistOpen,
        updatedAt: now,
      })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "seat_update_failed");
    return mapSchoolSeat(data as Record<string, unknown>);
  }

  const { data, error } = await supabase
    .from(T.SchoolSeat)
    .insert({
      id: newId(),
      classKey: input.classKey,
      labelHinglish: input.labelHinglish,
      labelEn: input.labelEn,
      totalSeats: input.totalSeats,
      filledSeats: input.filledSeats,
      waitlistOpen: input.waitlistOpen,
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "seat_insert_failed");
  return mapSchoolSeat(data as Record<string, unknown>);
}

export async function listVisitSlots(activeOnly = true): Promise<VisitSlotRow[]> {
  let query = supabase.from(T.VisitSlot).select("*").order("startsAt", { ascending: true });
  if (activeOnly) query = query.eq("isActive", true);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map(mapVisitSlotRow);
}

/** Open slots for the WhatsApp bot (starts in the future, booked < capacity). */
export async function availableVisitSlotsForBot(now = new Date(), limit = 3) {
  try {
    const rows = await listVisitSlots(true);
    return rows
      .filter((row) => row.startsAt.getTime() > now.getTime() + 30 * 60 * 1000 && row.booked < row.capacity)
      .slice(0, limit)
      .map((row) => {
        const title = row.label.length <= 24 ? row.label : `${row.label.slice(0, 23)}…`;
        return {
          id: row.id,
          at: row.startsAt.toISOString(),
          title: { hinglish: title, en: title },
          capacity: row.capacity,
          booked: row.booked,
        };
      });
  } catch {
    return [];
  }
}

export async function reserveVisitSlotInDb(slotId: string) {
  const { data, error } = await supabase.from(T.VisitSlot).select("*").eq("id", slotId).maybeSingle();
  if (error || !data) throw new Error(error?.message || "visit_slot_missing");
  const slot = mapVisitSlotRow(data as Record<string, unknown>);
  if (slot.booked >= slot.capacity) throw new Error("VISIT_SLOT_FULL");
  const { data: updated, error: upErr } = await supabase
    .from(T.VisitSlot)
    .update({ booked: slot.booked + 1, updatedAt: new Date().toISOString() })
    .eq("id", slotId)
    .select("*")
    .single();
  if (upErr || !updated) throw new Error(upErr?.message || "visit_slot_reserve_failed");
  return mapVisitSlotRow(updated as Record<string, unknown>);
}

export async function releaseVisitSlotInDb(slotId: string) {
  const { data, error } = await supabase.from(T.VisitSlot).select("*").eq("id", slotId).maybeSingle();
  if (error || !data) return null;
  const slot = mapVisitSlotRow(data as Record<string, unknown>);
  const booked = Math.max(0, slot.booked - 1);
  const { data: updated, error: upErr } = await supabase
    .from(T.VisitSlot)
    .update({ booked, updatedAt: new Date().toISOString() })
    .eq("id", slotId)
    .select("*")
    .single();
  if (upErr || !updated) return null;
  return mapVisitSlotRow(updated as Record<string, unknown>);
}

export async function listLeadsForVisitSlots(slotIds: string[]) {
  if (!slotIds.length) return [];
  const { data, error } = await supabase
    .from(T.Lead)
    .select("id, name, profileName, waId, childName, visitSlotId, visitAt, crmStatus")
    .in("visitSlotId", slotIds)
    .order("visitAt", { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as {
    id: string;
    name: string | null;
    profileName: string | null;
    waId: string;
    childName: string | null;
    visitSlotId: string | null;
    visitAt: string | null;
    crmStatus: string;
  }[];
}

export async function upsertVisitSlot(input: {
  id?: string;
  label: string;
  startsAt: string;
  capacity: number;
  booked?: number;
  isActive?: boolean;
}): Promise<VisitSlotRow> {
  const now = new Date().toISOString();
  if (input.id) {
    const { data, error } = await supabase
      .from(T.VisitSlot)
      .update({
        label: input.label,
        startsAt: input.startsAt,
        capacity: input.capacity,
        booked: input.booked ?? 0,
        isActive: input.isActive ?? true,
        updatedAt: now,
      })
      .eq("id", input.id)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "visit_slot_update_failed");
    return mapVisitSlotRow(data as Record<string, unknown>);
  }
  const { data, error } = await supabase
    .from(T.VisitSlot)
    .insert({
      id: newId(),
      label: input.label,
      startsAt: input.startsAt,
      capacity: input.capacity,
      booked: input.booked ?? 0,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "visit_slot_insert_failed");
  return mapVisitSlotRow(data as Record<string, unknown>);
}

export async function listBusRoutes(): Promise<BusRouteRow[]> {
  const { data, error } = await supabase.from(T.BusRoute).select("*").order("areaLabel");
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map(mapBusRoute);
}

export async function busRoutesMap(): Promise<Record<string, string>> {
  try {
    const rows = await listBusRoutes();
    if (!rows.length) return { ...BUS_ROUTES };
    const map: Record<string, string> = {};
    for (const r of rows) map[r.areaKey] = r.routeName;
    return map;
  } catch {
    return { ...BUS_ROUTES };
  }
}

export async function upsertBusRoute(input: {
  areaKey: string;
  areaLabel: string;
  routeName: string;
}): Promise<BusRouteRow> {
  const now = new Date().toISOString();
  const { data: existing } = await supabase
    .from(T.BusRoute)
    .select("id")
    .eq("areaKey", input.areaKey)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from(T.BusRoute)
      .update({ areaLabel: input.areaLabel, routeName: input.routeName, updatedAt: now })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "route_update_failed");
    return mapBusRoute(data as Record<string, unknown>);
  }

  const { data, error } = await supabase
    .from(T.BusRoute)
    .insert({
      id: newId(),
      areaKey: input.areaKey,
      areaLabel: input.areaLabel,
      routeName: input.routeName,
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "route_insert_failed");
  return mapBusRoute(data as Record<string, unknown>);
}

/** Ensure a few future VisitSlot rows exist so the bot can offer campus visits. */
export async function seedSampleVisitSlotsIfEmpty() {
  const existing = await listVisitSlots(false);
  if (existing.length) return existing;
  const samples = [
    { days: 1, hour: 11, minute: 0, label: "Kal 11 AM" },
    { days: 2, hour: 16, minute: 0, label: "Parso 4 PM" },
    { days: 5, hour: 10, minute: 30, label: "Weekend 10:30 AM" },
  ];
  const created = [];
  for (const sample of samples) {
    const startsAt = new Date();
    startsAt.setDate(startsAt.getDate() + sample.days);
    startsAt.setHours(sample.hour, sample.minute, 0, 0);
    created.push(
      await upsertVisitSlot({
        label: sample.label,
        startsAt: startsAt.toISOString(),
        capacity: 6,
        booked: 0,
        isActive: true,
      }),
    );
  }
  return created;
}

export async function seedDefaultSeatsAndRoutes() {
  for (const seat of DEFAULT_SEATS) {
    await upsertSchoolSeat({
      classKey: seat.class_key,
      labelHinglish: seat.hinglish,
      labelEn: seat.en,
      totalSeats: seat.total_seats,
      filledSeats: seat.filled_seats,
      waitlistOpen: seat.waitlist_open,
    });
  }
  for (const area of AREA_ROWS.en) {
    if (area.id === "other_area") continue;
    await upsertBusRoute({
      areaKey: area.id,
      areaLabel: area.title,
      routeName: BUS_ROUTES[area.id] || "Route ?",
    });
  }
  await seedSampleVisitSlotsIfEmpty();
}
