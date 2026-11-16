import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Untyped schema — tables created via Prisma historically; we map rows in @/lib/db/types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbClient = SupabaseClient<any, "public", any>;

const globalForSb = globalThis as unknown as { supabaseAdmin?: DbClient };

function requireEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) {
    throw new Error(`Missing ${name}. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.`);
  }
  return v;
}

/** Server-only Supabase client (service role). Never import from client components. */
export function getSupabaseAdmin(): DbClient {
  if (globalForSb.supabaseAdmin) return globalForSb.supabaseAdmin;

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }) as DbClient;

  globalForSb.supabaseAdmin = client;
  return client;
}

/** Lazy proxy so imports don't throw at module load before env is ready. */
export const supabase = new Proxy({} as DbClient, {
  get(_target, prop, receiver) {
    const client = getSupabaseAdmin();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
