import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { mapDemoSlot } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

const schema = z.object({
  title: z.string().min(3).max(120),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  capacity: z.number().int().min(1).max(500).default(1),
  joinUrl: z.string().url().optional(),
});

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data } = await supabase.from(T.DemoSlot).select("*").order("startsAt", { ascending: true });
  const slots = (data || []).map((r) => mapDemoSlot(r as Record<string, unknown>));
  return NextResponse.json({ slots });
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from(T.DemoSlot)
    .insert({
      id: newId(),
      title: parsed.data.title,
      startsAt: parsed.data.startsAt,
      endsAt: parsed.data.endsAt,
      capacity: parsed.data.capacity,
      joinUrl: parsed.data.joinUrl || null,
      heldCount: 0,
      paidCount: 0,
      isActive: true,
      timezone: "Asia/Kolkata",
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: error?.message || "create_failed" }, { status: 500 });
  }

  return NextResponse.json({ slot: mapDemoSlot(data as Record<string, unknown>) }, { status: 201 });
}
