"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toastFetch } from "@/lib/admin/toast-fetch";

export function SlotForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [capacity, setCapacity] = useState(1);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await toastFetch({ loading: "Creating slot…", success: "Slot added to calendar" }, () =>
        fetch("/api/admin/slots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
            capacity,
          }),
        }),
      );
      setTitle("");
      setStartsAt("");
      setEndsAt("");
      router.refresh();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="bf-card grid gap-3 p-4 md:grid-cols-2"
    >
      <p className="text-sm text-[var(--muted)] md:col-span-2">
        New slots appear on the bot calendar for that date. Users tap day → time.
      </p>
      <label className="text-sm md:col-span-2">
        Title
        <input
          className="bf-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Live Demo — Banking Basics"
          required
        />
      </label>
      <label className="text-sm">
        Starts
        <input
          type="datetime-local"
          className="bf-input"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          required
        />
      </label>
      <label className="text-sm">
        Ends
        <input
          type="datetime-local"
          className="bf-input"
          value={endsAt}
          onChange={(e) => setEndsAt(e.target.value)}
          required
        />
      </label>
      <label className="text-sm">
        Capacity
        <input
          type="number"
          min={1}
          className="bf-input"
          value={capacity}
          onChange={(e) => setCapacity(Number(e.target.value))}
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="bf-btn-primary px-4 py-2 text-sm disabled:opacity-50 md:col-span-2 md:w-fit"
      >
        Add slot
      </button>
    </form>
  );
}
