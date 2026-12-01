"use client";

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { DESK_TEMPLATES, fillTemplate } from "@/lib/admission/templates";
import { DEFAULT_SEATS } from "@/lib/bot/school/data";

type Campaign = {
  id: string;
  name: string;
  templateId: string;
  status: string;
  total: number;
  sent: number;
  replied: number;
  createdAt: string;
};

type EligibleLead = {
  id: string;
  name: string | null;
  waId: string;
  classKey: string | null;
  childName: string | null;
  sourceTag: string;
  crmStatus: string;
};

const CLASS_FILTERS = [
  { id: "all", label: "Sab classes" },
  ...DEFAULT_SEATS.map((s) => ({ id: s.class_key, label: s.hinglish })),
  { id: "unassigned", label: "Class nahi di" },
] as const;

const STATUS_FILTERS = [
  { id: "all", label: "Sab (first + follow-up)" },
  { id: "New", label: "New — pehli baar" },
  { id: "Contacted", label: "Contacted — follow-up" },
] as const;

function classLabel(classKey: string | null) {
  if (!classKey) return "—";
  return DEFAULT_SEATS.find((s) => s.class_key === classKey)?.hinglish || classKey;
}

function displayPhone(waId: string) {
  if (waId.startsWith("91") && waId.length === 12) return `+${waId.slice(0, 2)} ${waId.slice(2)}`;
  return waId;
}

export function CampaignsClient({
  initialCampaigns,
  initialLeads,
}: {
  initialCampaigns: Campaign[];
  eligibleCount?: number;
  initialLeads?: EligibleLead[];
}) {
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [leads] = useState<EligibleLead[]>(initialLeads || []);
  const [classFilter, setClassFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Set<string>>(() => new Set((initialLeads || []).map((l) => l.id)));
  const [name, setName] = useState("Nursery 2027-28");
  const [templateId, setTemplateId] = useState("admission_outreach_v1");
  const [batchSize, setBatchSize] = useState(100);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    let pool = leads;
    if (statusFilter === "New") pool = pool.filter((l) => l.crmStatus === "New");
    else if (statusFilter === "Contacted") {
      pool = pool.filter((l) => l.crmStatus !== "New");
    }
    if (classFilter === "unassigned") return pool.filter((l) => !l.classKey);
    if (classFilter !== "all") return pool.filter((l) => l.classKey === classFilter);
    return pool;
  }, [leads, classFilter, statusFilter]);

  const selectedInView = filtered.filter((l) => selected.has(l.id));
  const sendCount = Math.min(selectedInView.length, batchSize);

  const countsByClass = useMemo(() => {
    const base =
      statusFilter === "New"
        ? leads.filter((l) => l.crmStatus === "New")
        : statusFilter === "Contacted"
          ? leads.filter((l) => l.crmStatus !== "New")
          : leads;
    const map: Record<string, number> = { all: base.length, unassigned: 0 };
    for (const seat of DEFAULT_SEATS) map[seat.class_key] = 0;
    for (const lead of base) {
      if (!lead.classKey) map.unassigned += 1;
      else if (map[lead.classKey] !== undefined) map[lead.classKey] += 1;
    }
    return map;
  }, [leads, statusFilter]);

  const statusCounts = useMemo(
    () => ({
      all: leads.length,
      New: leads.filter((l) => l.crmStatus === "New").length,
      Contacted: leads.filter((l) => l.crmStatus !== "New").length,
    }),
    [leads],
  );

  const tpl = DESK_TEMPLATES.find((t) => t.id === templateId) || DESK_TEMPLATES[0];
  const estimate = Math.round(sendCount * 0.86 * 1.18);

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectFiltered(on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const lead of filtered) {
        if (on) next.add(lead.id);
        else next.delete(lead.id);
      }
      return next;
    });
  }

  function syncSelection(nextClass: string, nextStatus: string) {
    let pool = leads;
    if (nextStatus === "New") pool = pool.filter((l) => l.crmStatus === "New");
    else if (nextStatus === "Contacted") pool = pool.filter((l) => l.crmStatus !== "New");
    if (nextClass === "unassigned") pool = pool.filter((l) => !l.classKey);
    else if (nextClass !== "all") pool = pool.filter((l) => l.classKey === nextClass);
    setSelected(new Set(pool.map((l) => l.id)));
  }

  function setFilter(id: string) {
    setClassFilter(id);
    syncSelection(id, statusFilter);
    if (id !== "all" && id !== "unassigned") {
      const label = CLASS_FILTERS.find((c) => c.id === id)?.label || id;
      setName(statusFilter === "Contacted" ? `${label} follow-up` : `${label} outreach`);
    }
  }

  function setStatus(id: string) {
    setStatusFilter(id);
    syncSelection(classFilter, id);
    if (id === "Contacted") {
      setTemplateId("followup_d3_v1");
      setName((n) => (n.includes("follow-up") ? n : `${n} follow-up`));
    } else if (id === "New") {
      setTemplateId("admission_outreach_v1");
    }
  }

  async function launch() {
    if (!name.trim()) return toast.error("Campaign ka naam likhein.");
    if (!sendCount) return toast.error("Kam se kam ek lead select karein.");
    setBusy(true);
    try {
      const leadIds = selectedInView.slice(0, batchSize).map((l) => l.id);
      const res = await fetch("/api/admin/admission/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          templateId,
          batchSize,
          processNow: true,
          leadIds,
          classKey: classFilter !== "all" && classFilter !== "unassigned" ? classFilter : null,
          unassignedOnly: classFilter === "unassigned",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Launch failed");
      setCampaigns((prev) => [json.campaign, ...prev]);
      toast.success(`${leadIds.length} parents ko bhejna shuru`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Launch failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ad-grid" style={{ gap: 16 }}>
      <div className="ad-grid ad-g2">
        <div className="ad-card">
          <h2>Class + follow-up pool</h2>
          <p className="ad-muted">
            {leads.length} messageable leads (New + Contacted). Same number CSV dubara import = update, naya
            duplicate nahi. Follow-up: <b>Contacted</b> chip → followup template → bhejo.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`ad-chip ${statusFilter === f.id ? "ok" : ""}`}
                onClick={() => setStatus(f.id)}
                style={{ cursor: "pointer", border: "none" }}
              >
                {f.label} ({statusCounts[f.id as keyof typeof statusCounts] ?? 0})
              </button>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {CLASS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`ad-chip ${classFilter === f.id ? "ok" : ""}`}
                onClick={() => setFilter(f.id)}
                style={{ cursor: "pointer", border: "none" }}
              >
                {f.label} ({countsByClass[f.id] ?? 0})
              </button>
            ))}
          </div>
          <div className="ad-fld">
            <label>Campaign ka naam</label>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="ad-grid ad-g2e">
            <div className="ad-fld">
              <label>Template</label>
              <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                {DESK_TEMPLATES.filter((t) => t.category === "MARKETING").map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id}
                  </option>
                ))}
              </select>
            </div>
            <div className="ad-fld">
              <label>Batch size</label>
              <select value={batchSize} onChange={(e) => setBatchSize(Number(e.target.value))}>
                {[50, 100, 250, 500, 1000].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="ad-muted" style={{ marginBottom: 12 }}>
            Selected {selectedInView.length} · bhejenge {sendCount} · andaazan ₹{estimate}
          </div>
          <button type="button" className="ad-btn pri" disabled={busy || sendCount === 0} onClick={launch}>
            {busy ? "Sending…" : `Haan, ${sendCount} ko bhejein`}
          </button>
        </div>

        <div className="ad-card">
          <h2 style={{ marginBottom: 12 }}>Preview</h2>
          <div className="ad-phone">
            <div className="ad-tb">
              {fillTemplate(tpl.hinglish.body, { parent_name: "Parent" })}
              {tpl.hinglish.footer ? (
                <span style={{ display: "block", color: "var(--wa-meta)", fontSize: 12, marginTop: 6 }}>
                  {tpl.hinglish.footer}
                </span>
              ) : null}
            </div>
            {tpl.hinglish.buttons.map((b) => (
              <div className="ad-tbtn" key={b}>
                {b}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="ad-card">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>
            Leads · {filtered.length}
            {classFilter !== "all" ? ` · ${CLASS_FILTERS.find((c) => c.id === classFilter)?.label}` : ""}
          </h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="ad-btn sm" onClick={() => selectFiltered(true)}>
              Select all
            </button>
            <button type="button" className="ad-btn sm" onClick={() => selectFiltered(false)}>
              Clear
            </button>
          </div>
        </div>
        {filtered.length === 0 ? (
          <div className="ad-muted">
            Is filter mein koi lead nahi.{" "}
            <a href="/admin/import">CSV → Leads</a> se import karo, ya status chip{" "}
            <b>Sab / Contacted</b> try karo.
          </div>
        ) : (
          <table className="ad-table">
            <thead>
              <tr>
                <th></th>
                <th>Parent</th>
                <th>Number</th>
                <th>Class</th>
                <th>Status</th>
                <th>Child</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.has(lead.id)}
                      onChange={() => toggleOne(lead.id)}
                    />
                  </td>
                  <td>{lead.name || "—"}</td>
                  <td>
                    <a href={`/admin/inbox?lead=${lead.id}`} style={{ textDecoration: "none" }}>
                      {displayPhone(lead.waId)}
                    </a>
                  </td>
                  <td>
                    <span className="ad-chip ok">{classLabel(lead.classKey)}</span>
                  </td>
                  <td>
                    <span className={`ad-chip ${lead.crmStatus === "New" ? "ok" : ""}`}>
                      {lead.crmStatus}
                    </span>
                  </td>
                  <td>{lead.childName || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="ad-card">
        <h2 style={{ marginBottom: 12 }}>Campaigns</h2>
        {campaigns.length === 0 ? (
          <div className="ad-muted">Abhi koi campaign nahi.</div>
        ) : (
          campaigns.map((c) => (
            <div
              key={c.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                padding: "12px 0",
                borderBottom: "1px solid var(--line)",
                flexWrap: "wrap",
              }}
            >
              <div>
                <b>{c.name}</b>
                <div className="ad-muted" style={{ fontSize: 12 }}>
                  {c.templateId} · {c.status}
                </div>
              </div>
              <div className="ad-muted" style={{ fontSize: 12 }}>
                sent {c.sent}/{c.total}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
