import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { mapDemoSlot, mapEnrollment, mapLead, mapPayment } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

const patchSchema = z.object({
  status: z
    .enum(["held", "pending_payment", "paid", "attended", "no_show", "cancelled", "expired"])
    .optional(),
  joinUrl: z.string().url().nullable().optional(),
  notes: z.string().max(500).optional(),
});

type Params = { params: Promise<{ id: string }> };

async function loadEnrollment(id: string) {
  const { data } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), slot:DemoSlot(*), attendance:Attendance(*), payments:Payment(*)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  return {
    ...mapEnrollment(r),
    lead: mapLead(r.lead as Record<string, unknown>),
    slot: mapDemoSlot(r.slot as Record<string, unknown>),
    attendance: r.attendance || null,
    payments: Array.isArray(r.payments)
      ? (r.payments as Record<string, unknown>[])
          .map(mapPayment)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, 5)
      : [],
  };
}

export async function GET(_req: Request, { params }: Params) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const enrollment = await loadEnrollment(id);
  if (!enrollment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ enrollment });
}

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

  const enrollment = await loadEnrollment(id);
  if (!enrollment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  if (parsed.data.joinUrl !== undefined) {
    await supabase
      .from(T.DemoSlot)
      .update({ joinUrl: parsed.data.joinUrl, updatedAt: nowIso })
      .eq("id", enrollment.slotId);
  }

  if (parsed.data.status) {
    await supabase
      .from(T.Enrollment)
      .update({
        status: parsed.data.status,
        cancelledAt:
          parsed.data.status === "cancelled" ? nowIso : enrollment.cancelledAt?.toISOString() || null,
        updatedAt: nowIso,
      })
      .eq("id", id);

    let botState: string | null = null;
    if (parsed.data.status === "attended") botState = "ATTENDED";
    else if (parsed.data.status === "no_show") botState = "NO_SHOW";
    else if (parsed.data.status === "paid") botState = "PAID";
    else if (parsed.data.status === "cancelled" || parsed.data.status === "expired") {
      botState = "SHOWING_SLOTS";
    }
    if (botState) {
      await supabase.from(T.Lead).update({ botState, updatedAt: nowIso }).eq("id", enrollment.leadId);
    }
  }

  if (parsed.data.notes !== undefined) {
    const { data: att } = await supabase
      .from(T.Attendance)
      .select("id")
      .eq("enrollmentId", id)
      .maybeSingle();
    if (att) {
      await supabase
        .from(T.Attendance)
        .update({ notes: parsed.data.notes, updatedAt: nowIso })
        .eq("enrollmentId", id);
    } else {
      await supabase.from(T.Attendance).insert({
        id: newId(),
        enrollmentId: id,
        leadId: enrollment.leadId,
        status: "absent",
        notes: parsed.data.notes,
        markedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  const refreshed = await loadEnrollment(id);
  return NextResponse.json({ ok: true, enrollment: refreshed });
}
