"use client";

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { DESK_TEMPLATES } from "@/lib/admission/templates";

type LeadRow = {
  id: string;
  waId: string;
  name: string | null;
  profileName: string | null;
  childName: string | null;
  classKey: string | null;
  crmStatus: string;
  sourceTag: string;
  optOut: boolean;
  botPaused: boolean;
};

export function LeadsClient({ initialLeads }: { initialLeads: LeadRow[] }) {
  const [leads, setLeads] = useState(initialLeads);
  const [q, setQ] = useState("");
  const [src, setSrc] = useState("");
  const [st, setSt] = useState("");
  const [selected, setSelected] = useState<LeadRow | null>(null);
  const [tpl, setTpl] = useState(DESK_TEMPLATES[0]?.id || "");

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (src && l.sourceTag !== src) return false;
      if (st && l.crmStatus !== st) return false;
      if (!q.trim()) return true;
      const hay = `${l.name || ""} ${l.profileName || ""} ${l.childName || ""} ${l.waId}`.toLowerCase();
      return hay.includes(q.trim().toLowerCase());
    });
  }, [leads, q, src, st]);

  const sources = [...new Set(leads.map((l) => l.sourceTag))].sort();
  const statuses = [...new Set(leads.map((l) => l.crmStatus))].sort();

  async function patch(body: Record<string, unknown>) {
    const res = await fetch("/api/admin/admission/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error || "Update failed");
      return;
    }
    toast.success("Updated");
    if (json.lead) {
      setLeads((prev) => prev.map((l) => (l.id === json.lead.id ? { ...l, ...json.lead } : l)));
      setSelected((s) => (s && s.id === json.lead.id ? { ...s, ...json.lead } : s));
    }
  }

  return (
    <div className="ad-grid ad-g2">
      <div className="ad-card pad0" style={{ padding: 0, overflow: "hidden" }}>
        <div className="ad-toolbar" style={{ padding: 12 }}>
          <input
            type="search"
            placeholder="Naam ya phone se dhundhein"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select value={src} onChange={(e) => setSrc(e.target.value)}>
            <option value="">Saare sources</option>
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select value={st} onChange={(e) => setSt(e.target.value)}>
            <option value="">Saare status</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="ad-table">
            <thead>
              <tr>
                <th>Parent</th>
                <th>Child / Class</th>
                <th>Source</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="ad-muted" style={{ textAlign: "center", padding: 24 }}>
                    Koi lead nahi mili.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr
                    key={l.id}
                    className="row"
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelected(l)}
                  >
                    <td>
                      {l.name || l.profileName || "—"}
                      <small className="ad-muted" style={{ display: "block" }}>
                        {l.waId}
                      </small>
                    </td>
                    <td>
                      {l.childName || "—"}
                      <small className="ad-muted" style={{ display: "block" }}>
                        {l.classKey || "—"}
                      </small>
                    </td>
                    <td>{l.sourceTag}</td>
                    <td>
                      <span className={`ad-chip ${l.optOut ? "bad" : l.botPaused ? "warn" : "ok"}`}>
                        {l.crmStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ad-card">
        {!selected ? (
          <div className="ad-muted">Lead select karein details ke liye.</div>
        ) : (
          <>
            <h2>{selected.name || selected.profileName || "Lead"}</h2>
            <p className="ad-muted">{selected.waId}</p>
            <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, margin: "14px 0" }}>
              <div>
                <dt className="ad-muted" style={{ fontSize: 12 }}>
                  Child
                </dt>
                <dd style={{ margin: 0, fontWeight: 500 }}>{selected.childName || "—"}</dd>
              </div>
              <div>
                <dt className="ad-muted" style={{ fontSize: 12 }}>
                  Class
                </dt>
                <dd style={{ margin: 0, fontWeight: 500 }}>{selected.classKey || "—"}</dd>
              </div>
              <div>
                <dt className="ad-muted" style={{ fontSize: 12 }}>
                  Source
                </dt>
                <dd style={{ margin: 0, fontWeight: 500 }}>{selected.sourceTag}</dd>
              </div>
              <div>
                <dt className="ad-muted" style={{ fontSize: 12 }}>
                  Status
                </dt>
                <dd style={{ margin: 0, fontWeight: 500 }}>{selected.crmStatus}</dd>
              </div>
            </dl>

            <div className="ad-fld">
              <label>CRM status</label>
              <select
                value={selected.crmStatus}
                onChange={(e) => patch({ id: selected.id, crmStatus: e.target.value })}
              >
                {[
                  "New",
                  "Contacted",
                  "Replied",
                  "Qualified",
                  "Waitlisted",
                  "Form filled",
                  "Visit booked",
                  "Visit done, interested",
                  "Admitted",
                  "Handover",
                  "Not interested",
                  "Opted out",
                  "Cold",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="ad-fld">
              <label>Template bhejein</label>
              <div style={{ display: "flex", gap: 8 }}>
                <select style={{ flex: 1 }} value={tpl} onChange={(e) => setTpl(e.target.value)}>
                  {DESK_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="ad-btn"
                  onClick={() => patch({ id: selected.id, sendTemplateId: tpl })}
                >
                  Bhejein
                </button>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <a className="ad-btn sm" href={`/admin/inbox?lead=${selected.id}`}>
                Inbox mein kholein
              </a>
              <button
                type="button"
                className="ad-btn sm"
                onClick={() => patch({ id: selected.id, crmStatus: "Visit done, interested" })}
              >
                Visit ho gaya
              </button>
              <button
                type="button"
                className="ad-btn sm"
                onClick={() => patch({ id: selected.id, crmStatus: "Admitted" })}
              >
                Admission confirm
              </button>
              <button
                type="button"
                className="ad-btn sm"
                onClick={() => patch({ id: selected.id, botPaused: !selected.botPaused })}
              >
                {selected.botPaused ? "Bot resume" : "Bot pause"}
              </button>
              <button
                type="button"
                className="ad-btn sm danger"
                onClick={() => patch({ id: selected.id, optOut: true, crmStatus: "Opted out" })}
              >
                Opt-out (STOP)
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
