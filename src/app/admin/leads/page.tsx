import { requireAdminPage } from "@/lib/auth/admin";
import { T } from "@/lib/db/tables";
import { mapLead } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  await requireAdminPage();

  const { data } = await supabase
    .from(T.Lead)
    .select("*")
    .order("createdAt", { ascending: false })
    .limit(100);
  const leads = (data || []).map((r) => mapLead(r as Record<string, unknown>));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Leads</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">WhatsApp funnel contacts</p>
      </div>
      <div className="bf-table-wrap">
        <table className="bf-table min-w-[800px]">
          <thead>
            <tr>
              <th>Name</th>
              <th>Location</th>
              <th>WA</th>
              <th>Locale</th>
              <th>State</th>
              <th>Source</th>
              <th>Referral</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td className="font-medium">{l.name || l.profileName || "—"}</td>
                <td>{l.city || "—"}</td>
                <td>{l.waId}</td>
                <td>{l.locale}</td>
                <td>
                  <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
                    {l.botState}
                  </span>
                </td>
                <td>{l.source}</td>
                <td>{l.referralCode}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
