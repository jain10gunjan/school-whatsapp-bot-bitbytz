"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    setLoading(false);
    if (!res.ok) {
      setError("Invalid username or password");
      return;
    }
    const next = searchParams.get("next");
    router.push(next && next.startsWith("/admin") ? next : "/admin");
    router.refresh();
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div
        className="pointer-events-none absolute inset-0 opacity-90"
        style={{
          background:
            "radial-gradient(700px 360px at 15% 10%, rgba(22,60,100,0.12), transparent 60%), radial-gradient(560px 320px at 90% 85%, rgba(255,107,31,0.14), transparent 55%)",
        }}
      />

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="bf-logo-mark text-3xl tracking-tight">
            <span className="bf-bank">Bank</span>
            <span className="bf-fincorp">fincorp</span>
          </p>
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
            Pan India Financial Solutions
          </p>
        </div>

        <div className="bf-card overflow-hidden">
          <div className="h-1.5 w-full" style={{ background: "var(--gradient-brand)" }} />
          <div className="p-7 sm:p-8">
            <h1 className="text-xl font-semibold text-[var(--ink)]">Admin sign in</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Enter your credentials to access the operations console.
            </p>

            <form onSubmit={onSubmit} className="mt-7 space-y-4">
              <label className="block text-sm font-medium text-[var(--ink)]">
                Username
                <input
                  className="bf-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="admin"
                  required
                />
              </label>
              <label className="block text-sm font-medium text-[var(--ink)]">
                Password
                <input
                  className="bf-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                />
              </label>
              {error ? (
                <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">{error}</p>
              ) : null}
              <button type="submit" disabled={loading} className="bf-btn-primary w-full px-4 py-2.5 text-sm">
                {loading ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[var(--muted)]">
          Protected area · Bank Fincorp internal use only
        </p>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-sm text-[var(--muted)]">
          Loading…
        </main>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
