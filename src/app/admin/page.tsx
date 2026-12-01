import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/admin";
import type { Lead } from "@/lib/db/types";
import {
  countHandoverOpen,
  countLeadsByCrmStatus,
  countLeadsBySourceTag,
  listEligibleCampaignLeads,
  listLeads,
} from "@/lib/db/queries/leads";

export const dynamic = "force-dynamic";

const FUNNEL = [
  "New",
  "Contacted",
  "Replied",
  "Qualified",
  "Visit booked",
  "Visit done, interested",
  "Admitted",
];

export default async function AdmissionOverviewPage() {
  await requireAdminPage();

  let byStatus: Record<string, number> = {};
  let bySource: Record<string, number> = {};
  let eligible = 0;
  let handover = 0;
  let recent: Lead[] = [];

  try {
    byStatus = await countLeadsByCrmStatus();
    bySource = await countLeadsBySourceTag();
    eligible = (await listEligibleCampaignLeads(5000)).length;
    handover = await countHandoverOpen();
    recent = await listLeads({ limit: 8 });
  } catch (err) {
    console.error("[admin overview]", err);
  }

  const total = Object.values(byStatus).reduce((a, b) => a + b, 0) || 1;
  const maxFunnel = Math.max(1, ...FUNNEL.map((s) => byStatus[s] || 0));

  return (
    <>
      <div className="ad-top">
        <div>
          <h1>Overview</h1>
          <p>Admission funnel, channels aur aaj ka kaam ek jagah.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="ad-btn" href="/admin/import">
            CSV → Leads
          </Link>
          <Link className="ad-btn pri" href="/admin/campaigns">
            Bulk send kholein
          </Link>
        </div>
      </div>

      <div className="ad-card" style={{ marginBottom: 16 }}>
        <h2>{eligible} opted-in parents ko abhi message bhej sakte hain</h2>
        <div className="ad-muted" style={{ marginTop: 4 }}>
          Template chuno, ek click mein sabko WhatsApp par bhejo.
          {handover > 0 ? ` · ${handover} chats counselor handover par hain.` : ""}
        </div>
      </div>

      <div className="ad-grid ad-g4" style={{ marginBottom: 16 }}>
        <div className="ad-card ad-kpi">
          <div className="l">Total leads</div>
          <div className="v">{Object.values(byStatus).reduce((a, b) => a + b, 0)}</div>
        </div>
        <div className="ad-card ad-kpi">
          <div className="l">Qualified</div>
          <div className="v">{byStatus.Qualified || 0}</div>
        </div>
        <div className="ad-card ad-kpi">
          <div className="l">Visits booked</div>
          <div className="v">{byStatus["Visit booked"] || 0}</div>
        </div>
        <div className="ad-card ad-kpi">
          <div className="l">Handover open</div>
          <div className="v">{handover}</div>
        </div>
      </div>

      <div className="ad-grid ad-g2">
        <div className="ad-card">
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <h2>Funnel</h2>
            <span className="ad-muted">CRM status</span>
          </div>
          <div className="ad-funnel">
            {FUNNEL.map((status) => {
              const count = byStatus[status] || 0;
              const pct = Math.round((count / maxFunnel) * 100);
              return (
                <div className="ad-fr" key={status}>
                  <div>{status}</div>
                  <div className="bar">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                  <div className="num" style={{ textAlign: "right" }}>
                    {count}
                    <small className="ad-muted" style={{ display: "block" }}>
                      {Math.round((count / total) * 100)}%
                    </small>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ad-card">
          <h2 style={{ marginBottom: 12 }}>Sources</h2>
          {Object.keys(bySource).length === 0 ? (
            <div className="ad-muted">Abhi koi lead nahi.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {Object.entries(bySource)
                .sort((a, b) => b[1] - a[1])
                .map(([tag, count]) => (
                  <div key={tag} style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{tag}</span>
                    <b>{count}</b>
                  </div>
                ))}
            </div>
          )}

          <h2 style={{ margin: "20px 0 12px" }}>Recent leads</h2>
          <table className="ad-table">
            <thead>
              <tr>
                <th>Parent</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={2} className="ad-muted">
                    Koi lead nahi — WhatsApp pe message aane do ya sheet upload karo.
                  </td>
                </tr>
              ) : (
                recent.map((l) => (
                  <tr key={l.id}>
                    <td>
                      {l.name || l.profileName || "—"}
                      <small className="ad-muted" style={{ display: "block" }}>
                        {l.waId}
                      </small>
                    </td>
                    <td>
                      <span className="ad-chip">{l.crmStatus}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <div style={{ marginTop: 12 }}>
            <Link className="ad-btn sm" href="/admin/leads">
              Saari leads
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
