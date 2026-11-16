import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { T } from "@/lib/db/tables";
import { mapDemoSlot } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

const patchSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  capacity: z.number().int().min(1).max(500).optional(),
  joinUrl: z.string().url().nullable().optional(),
  isActive: z.boolean().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { data: existing } = await supabase.from(T.DemoSlot).select("id").eq("id", id).maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const data = parsed.data;
  const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (data.title !== undefined) patch.title = data.title;
  if (data.startsAt !== undefined) patch.startsAt = data.startsAt;
  if (data.endsAt !== undefined) patch.endsAt = data.endsAt;
  if (data.capacity !== undefined) patch.capacity = data.capacity;
  if (data.joinUrl !== undefined) patch.joinUrl = data.joinUrl;
  if (data.isActive !== undefined) patch.isActive = data.isActive;

  const { data: row, error } = await supabase
    .from(T.DemoSlot)
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !row) {
    return NextResponse.json({ error: error?.message || "update_failed" }, { status: 500 });
  }

  return NextResponse.json({ slot: mapDemoSlot(row as Record<string, unknown>) });
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { data: existing } = await supabase.from(T.DemoSlot).select("id").eq("id", id).maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { count } = await supabase
    .from(T.Enrollment)
    .select("id", { count: "exact", head: true })
    .eq("slotId", id);

  if ((count || 0) > 0) {
    const { data: slot } = await supabase
      .from(T.DemoSlot)
      .update({ isActive: false, updatedAt: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    return NextResponse.json({
      slot: slot ? mapDemoSlot(slot as Record<string, unknown>) : null,
      softDeleted: true,
    });
  }

  await supabase.from(T.DemoSlot).delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
