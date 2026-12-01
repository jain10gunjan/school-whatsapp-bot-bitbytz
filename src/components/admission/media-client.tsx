"use client";

import { useState } from "react";
import toast from "react-hot-toast";

type Brochure = {
  id: string;
  filename: string;
  publicUrl: string | null;
  bytes: number | null;
  createdAt: string;
};

export function MediaClient({ initialBrochure }: { initialBrochure: Brochure | null }) {
  const [brochure, setBrochure] = useState(initialBrochure);
  const [busy, setBusy] = useState(false);

  async function upload(file: File | null) {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/admin/admission/media/brochure", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      setBrochure(json.brochure);
      toast.success("Brochure update ho gaya");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ad-card">
      {brochure ? (
        <div style={{ marginBottom: 16 }}>
          <h2>{brochure.filename}</h2>
          <p className="ad-muted">
            Uploaded {new Date(brochure.createdAt).toLocaleString("en-IN")}
            {brochure.bytes ? ` · ${(brochure.bytes / 1024).toFixed(1)} KB` : ""}
          </p>
          {brochure.publicUrl ? (
            <a className="ad-btn sm" href={brochure.publicUrl} target="_blank" rel="noreferrer">
              Open PDF
            </a>
          ) : (
            <span className="ad-muted">Public URL missing — check storage bucket.</span>
          )}
        </div>
      ) : (
        <p className="ad-muted">
          Abhi DB mein brochure nahi hai. Bot fallback use karega:{" "}
          <code>/school/Brochure_Fee_2027-28.pdf</code>
        </p>
      )}

      <label className="ad-drop">
        <input
          type="file"
          accept="application/pdf,.pdf"
          style={{ display: "none" }}
          disabled={busy}
          onChange={(e) => upload(e.target.files?.[0] || null)}
        />
        <b>{busy ? "Uploading…" : "Nayi brochure PDF upload karein"}</b>
        <span className="ad-muted">Max 16MB · application/pdf</span>
      </label>
    </div>
  );
}
