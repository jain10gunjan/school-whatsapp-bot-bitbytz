"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RewardActions({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function update(status: "approved" | "paid" | "rejected") {
    setBusy(true);
    await fetch(`/api/admin/rewards/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => update("approved")} className="bf-btn-secondary px-2 py-1 text-xs">
        Approve
      </button>
      <button type="button" disabled={busy} onClick={() => update("paid")} className="bf-btn-primary px-2 py-1 text-xs">
        Mark paid
      </button>
      <button type="button" disabled={busy} onClick={() => update("rejected")} className="rounded-md border border-[var(--line)] px-2 py-1 text-xs text-[var(--muted)]">
        Reject
      </button>
    </div>
  );
}
