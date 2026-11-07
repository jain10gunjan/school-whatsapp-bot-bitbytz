import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  status: z
    .enum(["held", "pending_payment", "paid", "attended", "no_show", "cancelled", "expired"])
    .optional(),
  joinUrl: z.string().url().nullable().optional(),
  notes: z.string().max(500).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: {
      lead: true,
      slot: true,
      attendance: true,
      payments: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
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

  const enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: { slot: true },
  });
  if (!enrollment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (parsed.data.joinUrl !== undefined) {
    await prisma.demoSlot.update({
      where: { id: enrollment.slotId },
      data: { joinUrl: parsed.data.joinUrl },
    });
  }

  if (parsed.data.status) {
    await prisma.enrollment.update({
      where: { id },
      data: {
        status: parsed.data.status,
        cancelledAt: parsed.data.status === "cancelled" ? new Date() : enrollment.cancelledAt,
      },
    });

    if (parsed.data.status === "attended") {
      await prisma.lead.update({ where: { id: enrollment.leadId }, data: { botState: "ATTENDED" } });
    } else if (parsed.data.status === "no_show") {
      await prisma.lead.update({ where: { id: enrollment.leadId }, data: { botState: "NO_SHOW" } });
    } else if (parsed.data.status === "paid") {
      await prisma.lead.update({ where: { id: enrollment.leadId }, data: { botState: "PAID" } });
    } else if (parsed.data.status === "cancelled" || parsed.data.status === "expired") {
      await prisma.lead.update({ where: { id: enrollment.leadId }, data: { botState: "SHOWING_SLOTS" } });
    }
  }

  if (parsed.data.notes !== undefined) {
    await prisma.attendance.upsert({
      where: { enrollmentId: id },
      update: { notes: parsed.data.notes },
      create: {
        enrollmentId: id,
        leadId: enrollment.leadId,
        status: "absent",
        notes: parsed.data.notes,
        markedAt: new Date(),
      },
    });
  }

  const refreshed = await prisma.enrollment.findUnique({
    where: { id },
    include: { lead: true, slot: true, attendance: true },
  });

  return NextResponse.json({ ok: true, enrollment: refreshed });
}
