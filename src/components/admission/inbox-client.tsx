"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

type LeadRow = {
  id: string;
  waId: string;
  name: string | null;
  profileName: string | null;
  crmStatus: string;
  botPaused: boolean;
  lastInboundAt: string | null;
};

type Msg = {
  id: string;
  direction: string;
  type: string;
  body: string | null;
  createdAt: string;
  payload?: { source?: string } | null;
};

export function InboxClient({
  initialLeads,
  initialLeadId,
}: {
  initialLeads: LeadRow[];
  initialLeadId: string | null;
}) {
  const [filter, setFilter] = useState<"all" | "handover">("all");
  const [selectedId, setSelectedId] = useState(initialLeadId || initialLeads[0]?.id || "");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const leads = useMemo(() => {
    if (filter === "handover") return initialLeads.filter((l) => l.botPaused);
    return initialLeads;
  }, [initialLeads, filter]);

  const selected = leads.find((l) => l.id === selectedId) || initialLeads.find((l) => l.id === selectedId);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/admin/admission/inbox/${selectedId}/messages`);
      const json = await res.json().catch(() => ({}));
      if (!cancelled && res.ok) setMessages(json.messages || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  async function sendText() {
    if (!selectedId || !text.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/admission/inbox/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: selectedId, text: text.trim(), pauseBot: true }),
      });
      const json = await res.json();
      if (!res.ok || json.ok === false) throw new Error(json.error || "Send failed");
      setText("");
      toast.success("Message bhej diya");
      const refresh = await fetch(`/api/admin/admission/inbox/${selectedId}/messages`);
      const data = await refresh.json();
      setMessages(data.messages || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Send failed");
    } finally {
      setBusy(false);
    }
  }

  async function sendPdf() {
    if (!selectedId || !file) {
      toast.error("PDF choose karein");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.set("leadId", selectedId);
      form.set("caption", "Document from admission desk");
      form.set("file", file);
      const res = await fetch("/api/admin/admission/inbox/send-document", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || json.ok === false) throw new Error(json.error || "PDF send failed");
      setFile(null);
      toast.success("PDF bhej diya");
      const refresh = await fetch(`/api/admin/admission/inbox/${selectedId}/messages`);
      const data = await refresh.json();
      setMessages(data.messages || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF send failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ad-inbox">
      <div className="ad-card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ display: "flex", gap: 6, padding: 10, borderBottom: "1px solid var(--line)" }}>
          <button
            type="button"
            className="ad-btn sm"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            style={filter === "all" ? { background: "var(--accent)", color: "var(--accent-ink)" } : {}}
          >
            All
          </button>
          <button
            type="button"
            className="ad-btn sm"
            aria-pressed={filter === "handover"}
            onClick={() => setFilter("handover")}
            style={
              filter === "handover" ? { background: "var(--accent)", color: "var(--accent-ink)" } : {}
            }
          >
            Handover
          </button>
        </div>
        <div className="ad-conv-list">
          {leads.map((l) => (
            <button
              key={l.id}
              type="button"
              className="ad-ci"
              aria-current={l.id === selectedId}
              onClick={() => setSelectedId(l.id)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 500 }}>
                <span>{l.name || l.profileName || l.waId}</span>
                <small className="ad-muted">{l.botPaused ? "paused" : l.crmStatus}</small>
              </div>
              <p className="ad-muted" style={{ margin: "2px 0 0", fontSize: 12 }}>
                {l.waId}
              </p>
            </button>
          ))}
          {leads.length === 0 ? <div className="ad-muted" style={{ padding: 16 }}>No chats</div> : null}
        </div>
      </div>

      <div className="ad-card ad-chatpane" style={{ padding: 0 }}>
        <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--line)" }}>
          <b>{selected?.name || selected?.profileName || "Chat"}</b>
          <small className="ad-muted" style={{ display: "block" }}>
            {selected?.waId || "Lead select karein"}
          </small>
        </div>
        <div className="ad-msgs">
          {messages.map((m) => {
            const role =
              m.direction === "inbound"
                ? "parent"
                : (m.payload as { source?: string } | null)?.source === "counselor"
                  ? "counselor"
                  : "bot";
            return (
              <div key={m.id} className={`ad-m ${role}`}>
                {m.body}
                <span className="meta">
                  {role} · {new Date(m.createdAt).toLocaleString("en-IN")}
                </span>
              </div>
            );
          })}
        </div>
        <div className="ad-comp">
          <div className="ad-muted" style={{ fontSize: 12 }}>
            Counselor reply bot ko pause kar dega. PDF bhi yahin se bhej sakte ho.
          </div>
          <div className="row">
            <input
              type="text"
              placeholder="Parent ko message likhein"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendText()}
            />
            <button type="button" className="ad-btn pri" disabled={busy} onClick={sendText}>
              Bhejein
            </button>
          </div>
          <div className="row" style={{ alignItems: "center" }}>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <button type="button" className="ad-btn" disabled={busy || !file} onClick={sendPdf}>
              PDF bhejein
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
