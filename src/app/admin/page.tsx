import { requireAdminPage } from "@/lib/auth/admin";
import { formatInrFromPaise } from "@/lib/utils";
import { T } from "@/lib/db/tables";
import { mapLead } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  await requireAdminPage();

  const [leadsRes, paidRes, heldRes, pendingPayRes, paidPayments, rewardsRes, recentRes] =
    await Promise.all([
      supabase.from(T.Lead).select("id", { count: "exact", head: true }),
      supabase.from(T.Enrollment).select("id", { count: "exact", head: true }).eq("status", "paid"),
      supabase.from(T.Enrollment).select("id", { count: "exact", head: true }).eq("status", "held"),
      supabase
        .from(T.Enrollment)
        .select("id", { count: "exact", head: true })
        .eq("status", "pending_payment"),
      supabase.from(T.Payment).select("amountPaise").eq("status", "paid"),
      supabase.from(T.ReferralReward).select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase
        .from(T.Lead)
        .select("id, name, waId, botState, source, createdAt")
        .order("createdAt", { ascending: false })
        .limit(8),
    ]);

  const revenuePaise = (paidPayments.data || []).reduce(
    (sum, p) => sum + Number((p as { amountPaise?: number }).amountPaise || 0),
    0,
  );

  const cards = [
    { label: "Leads", value: String(leadsRes.count || 0) },
    { label: "Paid enrollments", value: String(paidRes.count || 0) },
    {
      label: "Open holds",
      value: String((heldRes.count || 0) + (pendingPayRes.count || 0)),
    },
    { label: "Revenue", value: formatInrFromPaise(revenuePaise) },
    { label: "Pending rewards", value: String(rewardsRes.count || 0) },
  ];

  const recent = (recentRes.data || []).map((r) => mapLead(r as Record<string, unknown>));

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
