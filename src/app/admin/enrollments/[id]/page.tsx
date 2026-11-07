import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/prisma";
import { AttendanceButtons } from "@/components/attendance-buttons";
import { EnrollmentManagePanel } from "@/components/enrollment-manage-panel";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EnrollmentDetailPage({ params }: Props) {
  await requireAdminPage();
  const { id } = await params;
  const enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: { lead: true, slot: true, attendance: true },
  });
  if (!enrollment) notFound();

  const messages = await prisma.messageLog.findMany({
    where: { leadId: enrollment.leadId },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  const joinUrl = enrollment.slot.joinUrl || "";
  const slotWhen = enrollment.slot.startsAt.toLocaleString("en-IN", {
    timeZone: enrollment.slot.timezone,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/enrollments" className="text-sm text-[var(--muted)] hover:text-[var(--ink)]">
            ← Enrollments
          </Link>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Manage booking</h1>
        </div>
        {(enrollment.status === "paid" ||
          enrollment.status === "attended" ||
          enrollment.status === "no_show") && (
          <AttendanceButtons enrollmentId={enrollment.id} />
        )}
      </div>

      <EnrollmentManagePanel
        enrollmentId={enrollment.id}
        leadName={enrollment.lead.name || enrollment.lead.profileName || enrollment.lead.waId}
        waId={enrollment.lead.waId}
        status={enrollment.status}
        slotTitle={enrollment.slot.title}
        slotWhen={slotWhen}
        joinUrl={joinUrl}
        classReminders={enrollment.classReminders}
        messages={messages.map((m) => ({
          id: m.id,
          direction: m.direction,
          body: m.body,
          type: m.type,
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
