import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/prisma";
import { formatInrFromPaise } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  await requireAdminPage();

  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { lead: true, enrollment: { include: { slot: true } } },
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
