import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin";
import { AttendanceButtons } from "@/components/attendance-buttons";
import { EnrollmentManagePanel } from "@/components/enrollment-manage-panel";
import { T } from "@/lib/db/tables";
import { mapDemoSlot, mapEnrollment, mapLead, mapMessageLog } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EnrollmentDetailPage({ params }: Props) {
  await requireAdminPage();
  const { id } = await params;
  const { data } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), slot:DemoSlot(*), attendance:Attendance(*)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const r = data as Record<string, unknown>;
  const enrollment = {
    ...mapEnrollment(r),
    lead: mapLead(r.lead as Record<string, unknown>),
    slot: mapDemoSlot(r.slot as Record<string, unknown>),
  };

  const { data: msgRows } = await supabase
    .from(T.MessageLog)
    .select("*")
    .eq("leadId", enrollment.leadId)
    .order("createdAt", { ascending: true })
    .limit(200);
  const messages = (msgRows || []).map((m) => mapMessageLog(m as Record<string, unknown>));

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
