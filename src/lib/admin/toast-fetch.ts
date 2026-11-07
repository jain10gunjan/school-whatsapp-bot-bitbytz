"use client";

import toast from "react-hot-toast";

/** Run a fetch behind toast.promise; throws if !res.ok so toast shows error. */
export async function toastFetch(
  label: { loading: string; success: string; error?: string },
  fn: () => Promise<Response>,
): Promise<Response> {
  return toast.promise(
    (async () => {
      const res = await fn();
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || label.error || `Failed (${res.status})`);
      }
      // Re-wrap so callers can still read a cloned-like body if needed
      return new Response(JSON.stringify(json), {
        status: res.status,
        headers: { "Content-Type": "application/json" },
      });
    })(),
    {
      loading: label.loading,
      success: label.success,
      error: (err: unknown) => (err instanceof Error ? err.message : label.error || "Something went wrong"),
    },
  );
}
