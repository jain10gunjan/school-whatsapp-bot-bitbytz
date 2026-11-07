"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toastFetch } from "@/lib/admin/toast-fetch";

type Props = {
  id: string;
  title: string;
  startsAtLabel: string;
  heldCount: number;
  paidCount: number;
  capacity: number;
  isActive: boolean;
  joinUrl: string | null;
};

export function SlotAdminRow({
  id,
  title,
  startsAtLabel,
  heldCount,
  paidCount,
  capacity,
  isActive,
  joinUrl,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cap, setCap] = useState(capacity);
  const [active, setActive] = useState(isActive);
  const [link, setLink] = useState(joinUrl || "");

  async function patch(body: object, labels: { loading: string; success: string }) {
    if (busy) return;
    setBusy(true);
    try {
      await toastFetch(labels, () =>
        fetch(`/api/admin/slots/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
      setEditing(false);
      router.refresh();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Deactivate/delete this slot?")) return;
    if (busy) return;
    setBusy(true);
    try {
      await toastFetch({ loading: "Removing slot…", success: "Slot removed / hidden" }, () =>
        fetch(`/api/admin/slots/${id}`, { method: "DELETE" }),
      );
      router.refresh();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <tr className="border-t border-[var(--line)]">
        <td className="px-3 py-2">
          <div>{title}</div>
          {joinUrl ? <div className="truncate text-xs text-[var(--muted)]">{joinUrl}</div> : null}
        </td>
        <td className="px-3 py-2">{startsAtLabel}</td>
        <td className="px-3 py-2">{heldCount}</td>
        <td className="px-3 py-2">{paidCount}</td>
        <td className="px-3 py-2">{capacity}</td>
        <td className="px-3 py-2">{active ? "yes" : "no"}</td>
        <td className="px-3 py-2">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing((v) => !v)}
              className="rounded-md border border-[var(--line)] px-2 py-1 text-xs text-[var(--muted)]"
            >
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                patch(
                  { isActive: !active },
                  {
                    loading: active ? "Hiding…" : "Showing…",
                    success: active ? "Hidden from bot" : "Visible on bot",
                  },
                ).then(() => setActive(!active))
              }
              className="bf-btn-secondary px-2 py-1 text-xs"
            >
              {active ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className="rounded-md border border-[var(--danger)] px-2 py-1 text-xs text-[var(--danger)]"
            >
              Delete
            </button>
          </div>
        </td>
      </tr>
      {editing ? (
        <tr className="border-t border-[var(--line)] bg-[var(--bg)]">
          <td colSpan={7} className="px-3 py-3">
            <div className="flex flex-col gap-2 md:flex-row md:items-end">
              <label className="text-xs text-[var(--muted)]">
                Capacity
                <input
                  type="number"
                  min={1}
                  value={cap}
                  onChange={(e) => setCap(Number(e.target.value))}
                  className="mt-1 block w-28 rounded-md border border-[var(--line)] bg-transparent px-2 py-1 text-sm"
                />
              </label>
              <label className="min-w-0 flex-1 text-xs text-[var(--muted)]">
                Meet link
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="mt-1 block w-full rounded-md border border-[var(--line)] bg-transparent px-2 py-1 text-sm"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                Active in bot calendar
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  patch(
                    {
                      capacity: cap,
                      isActive: active,
                      joinUrl: link.trim() || null,
                    },
                    { loading: "Saving slot…", success: "Slot updated" },
                  )
                }
                className="bf-btn-primary px-3 py-1.5 text-sm"
              >
                Save
              </button>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
