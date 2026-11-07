import { NextResponse } from "next/server";
import { clearAdminSession } from "@/lib/auth/admin";

/** Wipes a stale/orphan admin cookie then sends the browser to login. */
export async function GET(req: Request) {
  await clearAdminSession();
  const login = new URL("/admin/login", req.url);
  const next = new URL(req.url).searchParams.get("next");
  if (next && next.startsWith("/admin") && !next.startsWith("/admin/login")) {
    login.searchParams.set("next", next);
  }
  const res = NextResponse.redirect(login);
  res.cookies.delete("bf_admin_session");
  return res;
}
