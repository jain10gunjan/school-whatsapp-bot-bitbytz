import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const COOKIE = "bf_admin_session";

function secretKey() {
  return new TextEncoder().encode(process.env.ADMIN_JWT_SECRET || "dev-only-change-me");
}

type SessionState = "ok" | "missing" | "invalid";

async function sessionState(req: NextRequest): Promise<SessionState> {
  const token = req.cookies.get(COOKIE)?.value;
  if (!token) return "missing";
  try {
    await jwtVerify(token, secretKey());
    return "ok";
  } catch {
    return "invalid";
  }
}

function redirectToLogin(req: NextRequest, pathname: string, clearCookie: boolean) {
  const login = new URL("/admin/login", req.url);
  if (pathname !== "/admin/login") {
    login.searchParams.set("next", pathname);
  }
  const res = NextResponse.redirect(login);
  if (clearCookie) {
    res.cookies.delete(COOKIE);
  }
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Always allow the login page through. Do NOT bounce authed users back to
  // /admin here — a JWT can still verify after the admin row was re-seeded,
  // which caused an infinite 307 loop with requireAdminPage.
  if (pathname === "/admin/login") {
    const state = await sessionState(req);
    if (state === "invalid") {
      const res = NextResponse.next();
      res.cookies.delete(COOKIE);
      return res;
    }
    return NextResponse.next();
  }

  const state = await sessionState(req);
  if (state !== "ok") {
    return redirectToLogin(req, pathname, state === "invalid");
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
