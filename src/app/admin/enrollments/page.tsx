import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/admin";
import { AttendanceButtons } from "@/components/attendance-buttons";
import { formatInrFromPaise } from "@/lib/utils";
import { T } from "@/lib/db/tables";
import { mapDemoSlot, mapEnrollment, mapLead } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EnrollmentsPage() {
  await requireAdminPage();

  const { data } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), slot:DemoSlot(*), attendance:Attendance(*)")
    .order("createdAt", { ascending: false })
    .limit(100);

  const enrollments = (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      ...mapEnrollment(r),
      lead: mapLead(r.lead as Record<string, unknown>),
      slot: mapDemoSlot(r.slot as Record<string, unknown>),
      attendance: r.attendance as { status?: string } | null,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Enrollments</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Open a booking to reply on WhatsApp, send the meet link, or fire a 10-min reminder.
        </p>
      </div>
      <div className="bf-table-wrap">
        <table className="bf-table min-w-[960px]">
          <thead>
            <tr>
              <th>Lead</th>
              <th>Slot</th>
              <th>Status</th>
              <th>Amount</th>
              <th>Attendance</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {enrollments.map((e) => (
              <tr key={e.id}>
                <td>
                  <div className="font-medium">{e.lead.name || e.lead.waId}</div>
                  <div className="text-xs text-[var(--muted)]">{e.lead.waId}</div>
                </td>
                <td>
                  <div>{e.slot.title}</div>
                  <div className="text-xs text-[var(--muted)]">
                    {e.slot.startsAt.toLocaleString("en-IN", { timeZone: e.slot.timezone })}
                  </div>
                </td>
                <td>
                  <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
                    {e.status}
                  </span>
                </td>
                <td>{formatInrFromPaise(e.amountPaise)}</td>
                <td>{e.attendance?.status || "—"}</td>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/enrollments/${e.id}`}
                      className="bf-btn-secondary px-2.5 py-1 text-xs"
                    >
                      Manage
                    </Link>
                    {e.status === "paid" || e.status === "attended" || e.status === "no_show" ? (
                      <AttendanceButtons enrollmentId={e.id} />
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
