"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function MarkPaidButton({ enrollmentId }: { enrollmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function markPaid() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/pay/dev/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentId }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Could not mark paid");
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={markPaid}
        className="bf-btn-primary px-4 py-2 text-sm disabled:opacity-60"
      >
        {busy ? "Marking…" : "Mark ₹99 paid (test)"}
      </button>
      {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
