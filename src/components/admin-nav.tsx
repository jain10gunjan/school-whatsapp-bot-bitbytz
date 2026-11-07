"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/enrollments", label: "Enrollments" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/slots", label: "Slots" },
  { href: "/admin/rewards", label: "Rewards" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav({ username }: { username: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <aside className="bf-card flex w-full flex-col gap-6 p-5 md:sticky md:top-6 md:w-60 md:self-start">
      <div>
        <p className="bf-logo-mark text-xl">
          <span className="bf-bank">Bank</span>
          <span className="bf-fincorp">fincorp</span>
        </p>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
          Admin console
        </p>
        <p className="mt-3 truncate rounded-md bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--muted)]">
          Signed in as <span className="font-medium text-[var(--ink)]">{username}</span>
        </p>
      </div>

      <nav className="flex flex-wrap gap-1.5 md:flex-col">
        {links.map((l) => {
          const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                active
                  ? "bg-[var(--primary)] text-white shadow-sm"
                  : "text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
              }`}
            >
              {l.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={logout}
        className="mt-auto self-start rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-medium text-[var(--muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
      >
        Sign out
      </button>
    </aside>
  );
}
