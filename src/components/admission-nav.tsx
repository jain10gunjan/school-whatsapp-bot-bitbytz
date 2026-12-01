"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/import", label: "CSV → Leads" },
  { href: "/admin/inbox", label: "Inbox" },
  { href: "/admin/seats", label: "Seats aur visits" },
  { href: "/admin/campaigns", label: "Bulk send" },
  { href: "/admin/templates", label: "Templates" },
  { href: "/admin/media", label: "Brochure PDF" },
];

export function AdmissionNav({
  username,
  handoverCount = 0,
}: {
  username: string;
  handoverCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = window.localStorage.getItem("ad-theme");
    if (saved === "dark" || saved === "light") setTheme(saved);
  }, []);

  useEffect(() => {
    const root = document.querySelector(".ad-root");
    if (root instanceof HTMLElement) root.dataset.theme = theme;
    window.localStorage.setItem("ad-theme", theme);
  }, [theme]);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <aside className="ad-rail">
      <div className="ad-brand">
        <div className="mark">VN</div>
        <div>
          <b>Admission Desk</b>
          <small>Vidya Niketan</small>
        </div>
      </div>

      <nav className="ad-nav" aria-label="Sections">
        {links.map((l) => {
          const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}>
              <span>{l.label}</span>
              {l.href === "/admin/inbox" && handoverCount > 0 ? (
                <span className="badge">{handoverCount}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="ad-railfoot">
        <label className="sw" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={theme === "dark"}
            onChange={(e) => setTheme(e.target.checked ? "dark" : "light")}
          />
          Dark mode
        </label>
        <div>
          Signed in as <b style={{ color: "var(--ink)" }}>{username}</b>
        </div>
        <button type="button" className="ad-btn sm" onClick={logout}>
          Sign out
        </button>
      </div>
    </aside>
  );
}
