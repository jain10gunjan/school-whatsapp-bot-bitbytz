import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { config } from "@/lib/config";
import { T } from "@/lib/db/tables";
import { mapAdminUser } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

const COOKIE = "bf_admin_session";

function secretKey() {
  return new TextEncoder().encode(config.jwtSecret);
}

function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

export async function verifyAdminPassword(username: string, password: string) {
  const { data } = await supabase
    .from(T.AdminUser)
    .select("*")
    .eq("email", normalizeUsername(username))
    .maybeSingle();
  if (!data) return null;
  const user = mapAdminUser(data as Record<string, unknown>);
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
    const { data } = await supabase
      .from(T.AdminUser)
      .select("*")
      .eq("id", payload.sub)
      .maybeSingle();
    if (!data) return null;
    return mapAdminUser(data as Record<string, unknown>);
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
  const { data } = await supabase.from(T.AdminUser).select("*").eq("id", adminId).maybeSingle();
  if (!data) return { ok: false as const, error: "Unauthorized" };
  const user = mapAdminUser(data as Record<string, unknown>);

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) return { ok: false as const, error: "Current password is incorrect" };

  if (newPassword.length < 8) {
    return { ok: false as const, error: "New password must be at least 8 characters" };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await supabase
    .from(T.AdminUser)
    .update({ passwordHash, updatedAt: new Date().toISOString() })
    .eq("id", adminId);
  return { ok: true as const };
}
