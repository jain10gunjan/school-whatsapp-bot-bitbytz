"use client";

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { DEFAULT_SEATS } from "@/lib/bot/school/data";

type ImportRow = {
  parentName: string;
  phone: string;
  classKey?: string;
  classRaw?: string;
};

const CLASS_OPTIONS = [
  { id: "nursery_kg", label: "Nursery / KG" },
  { id: "class_1_5", label: "Class 1 se 5" },
  { id: "class_6_8", label: "Class 6 se 8" },
] as const;

function guessClass(raw: string): string | undefined {
  const t = raw.toLowerCase().trim();
  if (!t) return undefined;
  if (t === "nursery_kg" || t === "class_1_5" || t === "class_6_8") return t;
  if (t.includes("nursery") || t.includes("kg") || t.includes("pre") || t.includes("lkg") || t.includes("ukg")) {
    return "nursery_kg";
  }
  if (t.includes("6") || t.includes("7") || t.includes("8") || t.includes("middle")) return "class_6_8";
  if (
    t.includes("1") ||
    t.includes("2") ||
    t.includes("3") ||
    t.includes("4") ||
    t.includes("5") ||
    t.includes("primary")
  ) {
    return "class_1_5";
  }
  return undefined;
}

function classLabel(key?: string) {
  if (!key) return "Class nahi di";
  return CLASS_OPTIONS.find((c) => c.id === key)?.label || key;
}

function parseCsv(text: string): ImportRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return [];

  const split = (line: string) => line.split(/,|\t|;/).map((p) => p.trim().replace(/^"|"$/g, ""));
  const header = split(lines[0]).map((h) => h.toLowerCase());
  const hasHeader =
    header.some((h) => /name|parent|naam/.test(h)) && header.some((h) => /phone|mobile|number|wa/.test(h));

  let nameIdx = 0;
  let phoneIdx = 1;
  let classIdx = 2;
  let start = 0;
  if (hasHeader) {
    nameIdx = header.findIndex((h) => /name|parent|naam/.test(h));
    phoneIdx = header.findIndex((h) => /phone|mobile|number|wa/.test(h));
    classIdx = header.findIndex((h) => /class|grade|standard|enquiry|category/.test(h));
    if (nameIdx < 0) nameIdx = 0;
    if (phoneIdx < 0) phoneIdx = 1;
    start = 1;
  }

  const rows: ImportRow[] = [];
  for (let i = start; i < lines.length; i++) {
    const parts = split(lines[i]);
    if (parts.length < 2) continue;
    const parentName = parts[nameIdx] || parts[0] || "";
    const phone = parts[phoneIdx] || parts[1] || "";
    const classRaw = classIdx >= 0 ? parts[classIdx] || "" : parts[2] || "";
    if (!phone) continue;
    if (/name|parent|phone|mobile/i.test(parentName) && /phone|mobile|number/i.test(phone)) continue;
    rows.push({
      parentName,
      phone,
      classRaw,
      classKey: classRaw ? guessClass(classRaw) : undefined,
    });
  }
  return rows;
}

const SAMPLE_CSV = `parent_name,phone,class
Anita Sharma,6260524980,Nursery
Ravi Patel,8602758854,Class 3
Meera Joshi,9876501234,KG
Suresh Verma,9123456780,Class 5
Pooja Nair,9988776655,Class 7
`;

export function ImportClient() {
  const [consent, setConsent] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; updated: number; skipped: number } | null>(
    null,
  );
  const [manual, setManual] = useState({ parentName: "", phone: "", classKey: "nursery_kg" });

  const byClass = useMemo(() => {
    const map: Record<string, number> = {
      nursery_kg: 0,
      class_1_5: 0,
      class_6_8: 0,
      none: 0,
    };
    for (const row of rows) {
      if (row.classKey && map[row.classKey] !== undefined) map[row.classKey] += 1;
      else map.none += 1;
    }
    return map;
  }, [rows]);

  function onFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const parsed = parseCsv(text);
      setRows(parsed);
      setResult(null);
      toast.success(`${parsed.length} parents CSV se nikale`);
    };
    reader.readAsText(file);
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vidya-niketan-leads-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function addManual() {
    if (!manual.phone.trim()) return toast.error("Phone number likhein");
    setRows((prev) => [
      ...prev,
      {
        parentName: manual.parentName.trim() || "Parent",
        phone: manual.phone.trim(),
        classKey: manual.classKey,
        classRaw: classLabel(manual.classKey),
      },
    ]);
    setManual({ parentName: "", phone: "", classKey: manual.classKey });
    setResult(null);
    toast.success("Row list mein add ho gayi");
  }

  function setRowClass(index: number, classKey: string) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, classKey: classKey || undefined } : row)),
    );
  }

  function applyClassToAll(classKey: string) {
    setRows((prev) => prev.map((row) => ({ ...row, classKey })));
    toast.success(`Sab rows → ${classLabel(classKey)}`);
  }

  async function importRows() {
    if (!consent) {
      toast.error("Pehle sahmati ka box tick karein.");
      return;
    }
    if (!rows.length) {
      toast.error("CSV upload karein ya manually add karein.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/admission/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consent: true,
          rows: rows.map((r) => ({
            parentName: r.parentName,
            phone: r.phone,
            classKey: r.classKey,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Import failed");
      setResult({
        imported: json.imported || 0,
        updated: json.updated || 0,
        skipped: json.skipped || 0,
      });
      toast.success(
        `Nayi ${json.imported || 0} · update ${json.updated || 0} · skip ${json.skipped || 0}`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ad-grid" style={{ gap: 16 }}>
      <div className="ad-card">
        <h2 style={{ marginTop: 0 }}>Kaise kaam karta hai</h2>
        <ol className="ad-muted" style={{ margin: "0 0 12px", paddingLeft: 18, lineHeight: 1.6 }}>
          <li>
            CSV mein <b>naam + number + class</b> rakhein (class = category: Nursery, Class 1–5, Class 6–8).
          </li>
          <li>
            Import ke baad leads <b>Bulk send</b> mein dikhengi — class + <b>Contacted</b> se follow-up bhejo.
          </li>
          <li>
            Same number CSV mein dubara = <b>duplicate lead nahi</b>, sirf name/class update. Pehli baar send
            ke baad status Contacted ho jata hai — wahi se follow-up.
          </li>
        </ol>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {DEFAULT_SEATS.map((s) => (
            <span className="ad-chip ok" key={s.class_key}>
              {s.hinglish}
            </span>
          ))}
        </div>
      </div>

      <div className="ad-grid ad-g2e">
        <div className="ad-card">
          <h2>1. CSV se parents lao</h2>
          <p className="ad-muted" style={{ marginTop: 0 }}>
            Columns: <code>parent_name, phone, class</code> — class likho &quot;Nursery&quot;, &quot;KG&quot;,
            &quot;Class 3&quot;, &quot;7&quot; wagaira; system category map karega.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <button type="button" className="ad-btn sm" onClick={downloadSample}>
              Sample CSV download
            </button>
            <a className="ad-btn sm" href="/admin/campaigns">
              Bulk send kholo
            </a>
          </div>
          <label className="ad-drop">
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              style={{ display: "none" }}
              onChange={(e) => onFile(e.target.files?.[0] || null)}
            />
            <b>CSV choose / drop</b>
            <span className="ad-muted">parent_name, phone, class</span>
          </label>
        </div>

        <div className="ad-card">
          <h2>Ya ek-ek number add karo</h2>
          <div className="ad-fld">
            <label>Parent naam</label>
            <input
              value={manual.parentName}
              onChange={(e) => setManual((m) => ({ ...m, parentName: e.target.value }))}
              placeholder="Anita Sharma"
            />
          </div>
          <div className="ad-fld">
            <label>WhatsApp number</label>
            <input
              value={manual.phone}
              onChange={(e) => setManual((m) => ({ ...m, phone: e.target.value }))}
              placeholder="6260524980"
            />
          </div>
          <div className="ad-fld">
            <label>Class enquiry (category)</label>
            <select
              value={manual.classKey}
              onChange={(e) => setManual((m) => ({ ...m, classKey: e.target.value }))}
            >
              {CLASS_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="ad-btn" onClick={addManual}>
            List mein add
          </button>
        </div>
      </div>

      {rows.length > 0 ? (
        <div className="ad-card">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0 }}>2. Preview · {rows.length} parents</h2>
            <div className="ad-muted" style={{ fontSize: 13 }}>
              Category: Nursery {byClass.nursery_kg} · 1–5 {byClass.class_1_5} · 6–8 {byClass.class_6_8} ·
              none {byClass.none}
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "12px 0" }}>
            <span className="ad-muted" style={{ alignSelf: "center" }}>
              Sabko ek category do:
            </span>
            {CLASS_OPTIONS.map((c) => (
              <button key={c.id} type="button" className="ad-btn sm" onClick={() => applyClassToAll(c.id)}>
                {c.label}
              </button>
            ))}
          </div>

          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            Ye numbers school ke records se hain aur parents ne WhatsApp ke liye sahmati di hai
          </label>

          <table className="ad-table">
            <thead>
              <tr>
                <th>Parent</th>
                <th>Number</th>
                <th>CSV class</th>
                <th>Bulk-send category</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.phone}-${i}`}>
                  <td>
                    <input
                      value={r.parentName}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((row, idx) =>
                            idx === i ? { ...row, parentName: e.target.value } : row,
                          ),
                        )
                      }
                      style={{ width: "100%", minWidth: 120 }}
                    />
                  </td>
                  <td>{r.phone}</td>
                  <td className="ad-muted">{r.classRaw || "—"}</td>
                  <td>
                    <select
                      value={r.classKey || ""}
                      onChange={(e) => setRowClass(i, e.target.value)}
                    >
                      <option value="">Class nahi di</option>
                      {CLASS_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="ad-btn pri" disabled={busy} onClick={importRows}>
              {busy ? "Saving…" : `3. ${rows.length} leads Bulk send pool mein daalo`}
            </button>
            <a className="ad-btn" href="/admin/campaigns">
              Bulk send → class filter
            </a>
          </div>
        </div>
      ) : null}

      {result ? (
        <div className="ad-card" style={{ background: "var(--accent-soft)" }}>
          <h2 style={{ marginTop: 0 }}>
            {result.imported} nayi · {result.updated} update (same number, no duplicate)
          </h2>
          <p className="ad-muted" style={{ marginBottom: 12 }}>
            {result.skipped} invalid skip. Same phone dubara CSV mein aaye to naya lead nahi banta —
            class/name update hota hai. Follow-up:{" "}
            <a href="/admin/campaigns">Bulk send</a> → <b>Contacted</b> chip → followup template.
          </p>
          <a className="ad-btn pri" href="/admin/campaigns">
            Bulk send kholo
          </a>
        </div>
      ) : null}
    </div>
  );
}
