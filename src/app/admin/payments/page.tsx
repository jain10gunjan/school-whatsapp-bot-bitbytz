import { requireAdminPage } from "@/lib/auth/admin";
import { formatInrFromPaise } from "@/lib/utils";
import { T } from "@/lib/db/tables";
import { mapDemoSlot, mapLead, mapPayment } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  await requireAdminPage();

  const { data } = await supabase
    .from(T.Payment)
    .select("*, lead:Lead(*), enrollment:Enrollment(*, slot:DemoSlot(*))")
    .order("createdAt", { ascending: false })
    .limit(100);

  const payments = (data || []).map((row) => {
    const r = row as Record<string, unknown>;
    const enrollment = r.enrollment as Record<string, unknown>;
    return {
      ...mapPayment(r),
      lead: mapLead(r.lead as Record<string, unknown>),
      enrollment: {
        slot: mapDemoSlot(enrollment.slot as Record<string, unknown>),
      },
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Payments</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Razorpay checkout activity</p>
      </div>
      <div className="bf-table-wrap">
        <table className="bf-table min-w-[900px]">
          <thead>
            <tr>
              <th>Lead</th>
              <th>Slot</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Link</th>
              <th>Paid at</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="font-medium">{p.lead.name || p.lead.waId}</td>
                <td>{p.enrollment.slot.title}</td>
                <td>{formatInrFromPaise(p.amountPaise)}</td>
                <td>
                  <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
                    {p.status}
                  </span>
                </td>
                <td>
                  {p.paymentLinkUrl ? (
                    <a
                      className="font-medium text-[var(--accent)] hover:underline"
                      href={p.paymentLinkUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{p.paidAt ? p.paidAt.toLocaleString("en-IN") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
