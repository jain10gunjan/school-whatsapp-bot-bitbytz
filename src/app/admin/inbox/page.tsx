import { requireAdminPage } from "@/lib/auth/admin";
import type { Lead } from "@/lib/db/types";
import { listLeads } from "@/lib/db/queries/leads";
import { InboxClient } from "@/components/admission/inbox-client";

export const dynamic = "force-dynamic";

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  let leads: Lead[] = [];
  try {
    leads = await listLeads({ limit: 100 });
  } catch (err) {
    console.error("[inbox]", err);
  }

  return (
    <>
      <div className="ad-top">
        <div>
          <h1>Inbox</h1>
          <p>Bot ki chats dekhein, zaroorat par khud sambhal lein.</p>
        </div>
      </div>
      <InboxClient
        initialLeads={JSON.parse(JSON.stringify(leads))}
        initialLeadId={sp.lead || null}
      />
    </>
  );
}
