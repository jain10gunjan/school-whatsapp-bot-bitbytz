"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toastFetch } from "@/lib/admin/toast-fetch";

export function AttendanceButtons({ enrollmentId }: { enrollmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function mark(status: "present" | "absent") {
    if (busy) return;
    setBusy(true);
    try {
      await toastFetch(
        {
          loading: status === "present" ? "Marking present…" : "Marking absent…",
          success: status === "present" ? "Marked present" : "Marked absent",
        },
        () =>
          fetch("/api/admin/attendance", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ enrollmentId, status }),
          }),
      );
      router.refresh();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => mark("present")}
        className="bf-btn-secondary px-2 py-1 text-xs"
      >
        Present
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => mark("absent")}
        className="rounded-md border border-[var(--line)] px-2 py-1 text-xs text-[var(--muted)]"
      >
        Absent
      </button>
    </div>
  );
}
