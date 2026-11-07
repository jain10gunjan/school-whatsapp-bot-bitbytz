"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toastFetch } from "@/lib/admin/toast-fetch";

type Props = {
  enrollmentId: string;
  leadName: string;
  waId: string;
  status: string;
  slotTitle: string;
  slotWhen: string;
  joinUrl: string;
  classReminders: number;
  messages: { id: string; direction: string; body: string | null; type: string; createdAt: string }[];
};

export function EnrollmentManagePanel({
  enrollmentId,
  leadName,
  waId,
  status,
  slotTitle,
  slotWhen,
  joinUrl: initialJoinUrl,
  classReminders,
  messages,
}: Props) {
  const router = useRouter();
  const [joinUrl, setJoinUrl] = useState(initialJoinUrl);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(labels: { loading: string; success: string }, fn: () => Promise<Response>) {
    if (busy) return;
    setBusy(true);
    try {
      await toastFetch(labels, fn);
      router.refresh();
    } catch {
      /* toast already showed error */
    } finally {
      setBusy(false);
    }
  }

  function outreach(body: object) {
    return fetch(`/api/admin/enrollments/${enrollmentId}/outreach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  return (
    <div className="space-y-6">
      <div className="bf-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{leadName}</h2>
            <p className="text-sm text-[var(--muted)]">{waId}</p>
            <p className="mt-2 text-sm">
              {slotTitle}
              <span className="text-[var(--muted)]"> · {slotWhen}</span>
            </p>
            <p className="mt-1 text-xs uppercase tracking-wide text-[var(--muted)]">
              Status: {status} · Reminders sent: {classReminders}
            </p>
          </div>
        </div>

        <label className="mt-4 block text-xs text-[var(--muted)]">Meet / join link</label>
        <div className="mt-1 flex flex-col gap-2 sm:flex-row">
          <input
            value={joinUrl}
            onChange={(e) => setJoinUrl(e.target.value)}
            placeholder="https://meet.google.com/..."
            className="bf-input mt-0 min-w-0 flex-1"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(
                { loading: "Saving link…", success: "Meet link saved" },
                () =>
                  fetch(`/api/admin/enrollments/${enrollmentId}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ joinUrl: joinUrl.trim() || null }),
                  }),
              )
            }
            className="rounded-md border border-[var(--line)] px-3 py-2 text-sm text-[var(--muted)]"
          >
            Save link
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run({ loading: "Sending meet link…", success: "Meet link sent on WhatsApp" }, () =>
                outreach({ type: "meet_link", ...(joinUrl.trim() ? { joinUrl: joinUrl.trim() } : {}) }),
              )
            }
            className="bf-btn-secondary px-3 py-2 text-sm"
          >
            Send meet link
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run({ loading: "Sending reminder…", success: "10-min reminder sent" }, () =>
                outreach({ type: "reminder", ...(joinUrl.trim() ? { joinUrl: joinUrl.trim() } : {}) }),
              )
            }
            className="bf-btn-primary px-3 py-2 text-sm"
          >
            Send 10-min reminder
          </button>
          <button
            type="button"
            disabled={busy || status === "cancelled"}
            onClick={() =>
              run({ loading: "Cancelling…", success: "Booking cancelled" }, () =>
                fetch(`/api/admin/enrollments/${enrollmentId}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ status: "cancelled" }),
                }),
              )
            }
            className="rounded-md border border-[var(--danger)] px-3 py-2 text-sm text-[var(--danger)]"
          >
            Cancel booking
          </button>
        </div>
      </div>

      <div className="bf-card p-5">
        <h3 className="text-sm font-medium text-[var(--muted)]">Reply to customer (WhatsApp)</h3>
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={4}
          placeholder="Type a message to send on WhatsApp…"
          className="bf-input mt-2"
        />
        <button
          type="button"
          disabled={busy || !reply.trim()}
          onClick={async () => {
            const text = reply.trim();
            await run({ loading: "Sending reply…", success: "Reply sent on WhatsApp" }, () =>
              outreach({ type: "reply", body: text }),
            );
            setReply("");
          }}
          className="bf-btn-secondary mt-2 px-3 py-2 text-sm disabled:opacity-50"
        >
          Send reply
        </button>
      </div>

      <div className="bf-card p-5">
        <h3 className="mb-3 text-sm font-medium text-[var(--muted)]">Conversation</h3>
        <div className="max-h-[420px] space-y-2 overflow-y-auto">
          {messages.length === 0 && (
            <p className="text-sm text-[var(--muted)]">No messages logged yet.</p>
          )}
          {messages.map((m) => {
            const outbound = m.direction === "outbound";
            return (
              <div
                key={m.id}
                className={`rounded-lg px-3 py-2 text-sm ${
                  outbound ? "ml-8 bg-[var(--primary)]/10" : "mr-8 bg-[var(--bg)]"
                }`}
              >
                <div className="mb-1 flex justify-between gap-2 text-[10px] uppercase tracking-wide text-[var(--muted)]">
                  <span>
                    {outbound ? "Admin / Bot" : "Customer"} · {m.type}
                  </span>
                  <span>{new Date(m.createdAt).toLocaleString("en-IN")}</span>
                </div>
                <p className="whitespace-pre-wrap break-words">{m.body || "—"}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
