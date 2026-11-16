import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { replyToLead } from "@/lib/whatsapp/client";
import { t } from "@/lib/i18n/messages";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { mapEnrollment, mapLead } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

const schema = z.object({
  enrollmentId: z.string().min(1),
  status: z.enum(["present", "absent"]),
  notes: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { data } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*)")
    .eq("id", parsed.data.enrollmentId)
    .maybeSingle();
  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const r = data as Record<string, unknown>;
  const enrollment = mapEnrollment(r);
  const lead = mapLead(r.lead as Record<string, unknown>);
  const nowIso = new Date().toISOString();

  const { data: att } = await supabase
    .from(T.Attendance)
    .select("id")
    .eq("enrollmentId", enrollment.id)
    .maybeSingle();

  if (att) {
    await supabase
      .from(T.Attendance)
      .update({
        status: parsed.data.status,
        notes: parsed.data.notes,
        markedAt: nowIso,
        updatedAt: nowIso,
      })
      .eq("enrollmentId", enrollment.id);
  } else {
    await supabase.from(T.Attendance).insert({
      id: newId(),
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
      markedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  await supabase
    .from(T.Enrollment)
    .update({
      status: parsed.data.status === "present" ? "attended" : "no_show",
      updatedAt: nowIso,
    })
    .eq("id", enrollment.id);

  await supabase
    .from(T.Lead)
    .update({
      botState: parsed.data.status === "present" ? "ATTENDED" : "NO_SHOW",
      updatedAt: nowIso,
    })
    .eq("id", enrollment.leadId);

  if (parsed.data.status === "present") {
    await replyToLead(lead, t(lead.locale).thanksAttendance);
  }

  return NextResponse.json({ ok: true });
}
