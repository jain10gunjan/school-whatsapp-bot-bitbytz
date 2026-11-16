import { requireAdminPage } from "@/lib/auth/admin";
import { RewardActions } from "@/components/reward-actions";
import { formatInrFromPaise } from "@/lib/utils";
import { T } from "@/lib/db/tables";
import { mapLead, mapReferralReward } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function RewardsPage() {
  await requireAdminPage();

  const { data: plain } = await supabase
    .from(T.ReferralReward)
    .select("*")
    .order("createdAt", { ascending: false })
    .limit(100);

  const rewards = [];
  for (const row of plain || []) {
    const reward = mapReferralReward(row as Record<string, unknown>);
    const [{ data: earner }, { data: source }] = await Promise.all([
      supabase.from(T.Lead).select("*").eq("id", reward.earnerLeadId).maybeSingle(),
      supabase.from(T.Lead).select("*").eq("id", reward.sourceLeadId).maybeSingle(),
    ]);
    rewards.push({
      ...reward,
      earner: earner ? mapLead(earner as Record<string, unknown>) : null,
      sourceLead: source ? mapLead(source as Record<string, unknown>) : null,
    });
  }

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
                <td className="font-medium">{r.earner?.name || r.earner?.waId || r.earnerLeadId}</td>
                <td>{r.sourceLead?.name || r.sourceLead?.waId || r.sourceLeadId}</td>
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
