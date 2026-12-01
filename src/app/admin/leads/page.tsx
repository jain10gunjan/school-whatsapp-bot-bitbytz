import { requireAdminPage } from "@/lib/auth/admin";
import type { Lead } from "@/lib/db/types";
import { listLeads } from "@/lib/db/queries/leads";
import { LeadsClient } from "@/components/admission/leads-client";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  await requireAdminPage();
  let leads: Lead[] = [];
  try {
    leads = await listLeads({ limit: 300 });
  } catch (err) {
    console.error("[leads page]", err);
  }

  return (
    <>
      <div className="ad-top">
        <div>
          <h1>Leads</h1>
          <p>Har source se aaye parents, status ke saath.</p>
        </div>
      </div>
      <LeadsClient initialLeads={JSON.parse(JSON.stringify(leads))} />
    </>
  );
}
