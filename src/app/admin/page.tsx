import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/prisma";
import { formatInrFromPaise } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  await requireAdminPage();

  const [leads, paid, pending, revenue, rewards] = await Promise.all([
    prisma.lead.count(),
    prisma.enrollment.count({ where: { status: "paid" } }),
    prisma.enrollment.count({ where: { status: { in: ["held", "pending_payment"] } } }),
    prisma.payment.aggregate({ where: { status: "paid" }, _sum: { amountPaise: true } }),
    prisma.referralReward.count({ where: { status: "pending" } }),
  ]);

  const cards = [
    { label: "Leads", value: String(leads) },
    { label: "Paid enrollments", value: String(paid) },
    { label: "Open holds", value: String(pending) },
    { label: "Revenue", value: formatInrFromPaise(revenue._sum.amountPaise || 0) },
    { label: "Pending rewards", value: String(rewards) },
  ];

  const recent = await prisma.lead.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
    select: { id: true, name: true, waId: true, botState: true, source: true, createdAt: true },
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--ink)]">Overview</h1>
        <p className="mt-1 text-[var(--muted)]">Live Demo funnel at a glance</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="bf-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{c.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--primary)]">{c.value}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-[var(--ink)]">Recent leads</h2>
        <div className="bf-table-wrap">
          <table className="bf-table min-w-[640px]">
            <thead>
              <tr>
                <th>Name</th>
                <th>WhatsApp</th>
                <th>State</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-[var(--muted)]">
                    No leads yet.
                  </td>
                </tr>
              ) : (
                recent.map((l) => (
                  <tr key={l.id}>
                    <td className="font-medium">{l.name || "—"}</td>
                    <td>{l.waId}</td>
                    <td>
                      <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
                        {l.botState}
                      </span>
                    </td>
                    <td>{l.source}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
