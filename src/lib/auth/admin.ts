import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";

const COOKIE = "bf_admin_session";

function secretKey() {
  return new TextEncoder().encode(config.jwtSecret);
}

function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

export async function verifyAdminPassword(username: string, password: string) {
  const user = await prisma.adminUser.findUnique({
    where: { email: normalizeUsername(username) },
  });
  if (!user) return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return null;
  return user;
}

export async function createAdminSession(adminId: string) {
  const token = await new SignJWT({ sub: adminId, role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${config.jwtTtlSeconds}s`)
    .sign(secretKey());

  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: config.jwtTtlSeconds,
  });
}

export async function clearAdminSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getAdminFromSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub) return null;
    return prisma.adminUser.findUnique({ where: { id: payload.sub } });
  } catch {
    return null;
  }
}

export async function requireAdmin() {
  const admin = await getAdminFromSession();
  if (!admin) {
    throw new Error("UNAUTHORIZED");
  }
  return admin;
}

/** Server pages: redirect to login if session is missing or invalid. */
export async function requireAdminPage() {
  const admin = await getAdminFromSession();
  if (admin) return admin;

  // Stale JWT (e.g. after re-seed) still passes middleware — clear via route
  // handler because Server Components cannot reliably mutate cookies.
  const jar = await cookies();
  if (jar.get(COOKIE)?.value) {
    redirect("/api/admin/clear-session");
  }
  redirect("/admin/login");
}

export async function changeAdminPassword(
  adminId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await prisma.adminUser.findUnique({ where: { id: adminId } });
  if (!user) return { ok: false as const, error: "Unauthorized" };

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) return { ok: false as const, error: "Current password is incorrect" };

  if (newPassword.length < 8) {
    return { ok: false as const, error: "New password must be at least 8 characters" };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.adminUser.update({ where: { id: adminId }, data: { passwordHash } });
  return { ok: true as const };
}
