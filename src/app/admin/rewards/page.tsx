import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/prisma";
import { RewardActions } from "@/components/reward-actions";
import { formatInrFromPaise } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function RewardsPage() {
  await requireAdminPage();

  const rewards = await prisma.referralReward.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { earner: true, sourceLead: true },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Referral rewards</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Approve or mark payouts</p>
      </div>
      <div className="bf-table-wrap">
        <table className="bf-table min-w-[900px]">
          <thead>
            <tr>
              <th>Earner</th>
              <th>Referred</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rewards.map((r) => (
              <tr key={r.id}>
                <td className="font-medium">{r.earner.name || r.earner.waId}</td>
                <td>{r.sourceLead.name || r.sourceLead.waId}</td>
                <td>{formatInrFromPaise(r.amountPaise)}</td>
                <td>
                  <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
                    {r.status}
                  </span>
                </td>
                <td>
                  {r.status === "pending" || r.status === "approved" ? <RewardActions id={r.id} /> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
