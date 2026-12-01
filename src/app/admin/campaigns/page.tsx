import { requireAdminPage } from "@/lib/auth/admin";
import type { Campaign, Lead } from "@/lib/db/types";
import { listCampaigns } from "@/lib/db/queries/campaigns";
import { listEligibleCampaignLeads } from "@/lib/db/queries/leads";
import { CampaignsClient } from "@/components/admission/campaigns-client";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  await requireAdminPage();
  let campaigns: Campaign[] = [];
  let leads: Lead[] = [];
  try {
    campaigns = await listCampaigns();
    leads = await listEligibleCampaignLeads(5000);
  } catch (err) {
    console.error("[campaigns]", err);
  }

  const initialLeads = leads.map((l) => ({
    id: l.id,
    name: l.name || l.profileName,
    waId: l.waId,
    classKey: l.classKey,
    childName: l.childName,
    sourceTag: l.sourceTag,
    crmStatus: l.crmStatus,
  }));

  return (
    <>
      <div className="ad-top">
        <div>
          <h1>Bulk send</h1>
          <p>Leads, numbers aur class enquiry dekh kar category-wise template bhejein.</p>
        </div>
      </div>
      <CampaignsClient
        initialCampaigns={JSON.parse(JSON.stringify(campaigns))}
        initialLeads={JSON.parse(JSON.stringify(initialLeads))}
      />
    </>
  );
}
