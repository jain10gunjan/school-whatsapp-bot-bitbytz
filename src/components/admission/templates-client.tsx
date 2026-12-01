"use client";

import { useState } from "react";
import { DESK_TEMPLATES, fillTemplate } from "@/lib/admission/templates";

export function TemplatesClient() {
  const [sel, setSel] = useState(DESK_TEMPLATES[0]?.id || "");
  const [lang, setLang] = useState<"hinglish" | "en">("hinglish");
  const tpl = DESK_TEMPLATES.find((t) => t.id === sel) || DESK_TEMPLATES[0];
  const copy = lang === "en" ? tpl.en : tpl.hinglish;

  return (
    <div className="ad-grid" style={{ gridTemplateColumns: "260px minmax(0,1fr)", gap: 16 }}>
      <div className="ad-card" style={{ padding: 0, overflow: "hidden" }}>
        {DESK_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSel(t.id)}
            style={{
              display: "block",
              width: "100%",
              textAlign: "left",
              border: 0,
              borderBottom: "1px solid var(--line)",
              padding: "10px 12px",
              background: t.id === sel ? "var(--surface-2)" : "transparent",
              color: "inherit",
              cursor: "pointer",
            }}
          >
            <b style={{ display: "block", fontWeight: 500 }}>{t.id}</b>
            <small className="ad-muted">
              {t.category} · {t.status}
            </small>
          </button>
        ))}
      </div>

      <div className="ad-card">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <div>
            <h2>{tpl.id}</h2>
            <span className={`ad-chip ${tpl.status === "Approved" ? "ok" : "warn"}`}>{tpl.status}</span>
          </div>
          <div style={{ display: "inline-flex", border: "1px solid var(--line)", borderRadius: 8, overflow: "hidden" }}>
            <button
              type="button"
              className="ad-btn sm"
              style={lang === "hinglish" ? { background: "var(--accent)", color: "var(--accent-ink)", border: 0 } : { border: 0 }}
              onClick={() => setLang("hinglish")}
            >
              Hinglish
            </button>
            <button
              type="button"
              className="ad-btn sm"
              style={lang === "en" ? { background: "var(--accent)", color: "var(--accent-ink)", border: 0 } : { border: 0 }}
              onClick={() => setLang("en")}
            >
              English
            </button>
          </div>
        </div>

        <div className="ad-phone" style={{ marginTop: 16 }}>
          <div className="ad-tb">
            {fillTemplate(copy.body, {
              parent_name: "Anita",
              child_name: "Aarav",
              visit_slot: "Somvar 11 AM",
            })}
            {copy.footer ? (
              <span style={{ display: "block", color: "var(--wa-meta)", fontSize: 12, marginTop: 6 }}>
                {copy.footer}
              </span>
            ) : null}
          </div>
          {copy.buttons.map((b) => (
            <div className="ad-tbtn" key={b}>
              {b}
            </div>
          ))}
        </div>
        <p className="ad-muted" style={{ marginTop: 12, fontSize: 12 }}>
          Meta approval status yahan manual hai. Submit bodies from docs/TEMPLATES.md.
        </p>
      </div>
    </div>
  );
}
