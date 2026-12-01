import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import {
  listBusRoutes,
  listLeadsForVisitSlots,
  listSchoolSeats,
  listVisitSlots,
  upsertBusRoute,
  upsertSchoolSeat,
  upsertVisitSlot,
} from "@/lib/db/queries/seats";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [seats, slots, routes] = await Promise.all([
    listSchoolSeats().catch(() => []),
    listVisitSlots(false).catch(() => []),
    listBusRoutes().catch(() => []),
  ]);
  const bookings = await listLeadsForVisitSlots(slots.map((s) => s.id)).catch(() => []);
  return NextResponse.json({ seats, slots, routes, bookings });
}

const seatSchema = z.object({
  type: z.literal("seat"),
  classKey: z.string(),
  labelHinglish: z.string(),
  labelEn: z.string(),
  totalSeats: z.number().int().min(0).max(500),
  filledSeats: z.number().int().min(0).max(500),
  waitlistOpen: z.boolean(),
});

const slotSchema = z.object({
  type: z.literal("slot"),
  id: z.string().optional(),
  label: z.string(),
  startsAt: z.string(),
  capacity: z.number().int().min(1).max(100),
  booked: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const routeSchema = z.object({
  type: z.literal("route"),
  areaKey: z.string(),
  areaLabel: z.string(),
  routeName: z.string(),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const seat = seatSchema.safeParse(body);
  if (seat.success) {
    const row = await upsertSchoolSeat(seat.data);
    return NextResponse.json({ ok: true, seat: row });
  }
  const slot = slotSchema.safeParse(body);
  if (slot.success) {
    const row = await upsertVisitSlot(slot.data);
    return NextResponse.json({ ok: true, slot: row });
  }
  const route = routeSchema.safeParse(body);
  if (route.success) {
    const row = await upsertBusRoute(route.data);
    return NextResponse.json({ ok: true, route: row });
  }
  return NextResponse.json({ error: "Invalid body" }, { status: 400 });
}
