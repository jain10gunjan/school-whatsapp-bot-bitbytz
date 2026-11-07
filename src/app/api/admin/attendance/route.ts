import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { prisma } from "@/lib/prisma";
import { replyToLead } from "@/lib/whatsapp/client";
import { t } from "@/lib/i18n/messages";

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

  const enrollment = await prisma.enrollment.findUnique({
    where: { id: parsed.data.enrollmentId },
    include: { lead: true },
  });
  if (!enrollment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.attendance.upsert({
    where: { enrollmentId: enrollment.id },
    update: {
      status: parsed.data.status,
      notes: parsed.data.notes,
      markedAt: new Date(),
    },
    create: {
      leadId: enrollment.leadId,
      enrollmentId: enrollment.id,
      status: parsed.data.status,
      notes: parsed.data.notes,
      markedAt: new Date(),
    },
  });

  await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: { status: parsed.data.status === "present" ? "attended" : "no_show" },
  });

  await prisma.lead.update({
    where: { id: enrollment.leadId },
    data: { botState: parsed.data.status === "present" ? "ATTENDED" : "NO_SHOW" },
  });

  if (parsed.data.status === "present") {
    await replyToLead(enrollment.lead, t(enrollment.lead.locale).thanksAttendance);
  }

  return NextResponse.json({ ok: true });
}
