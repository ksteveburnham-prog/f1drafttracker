// Helpers for scripts that talk to the LOCAL Supabase stack only.
import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface LocalStack { url: string; anonKey: string; serviceKey: string }

/** Read the local stack's URL and keys from `supabase status`. */
export function localStack(): LocalStack {
  let out: string;
  try {
    out = execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    throw new Error("The local Supabase stack isn't running. Start Docker Desktop, then run `npm run db:start`.\n" + String((e as Error).message));
  }
  const env: Record<string, string> = {};
  for (const line of out.split("\n")) {
    const m = line.match(/^([A-Z_]+)="?([^"]*)"?$/);
    if (m) env[m[1]] = m[2];
  }
  const url = env.API_URL;
  const anonKey = env.ANON_KEY || env.PUBLISHABLE_KEY;
  const serviceKey = env.SERVICE_ROLE_KEY || env.SECRET_KEY;
  if (!url || !anonKey || !serviceKey) throw new Error(`Couldn't read the local stack's URL and keys from \`supabase status\`:\n${out}`);
  assertLocal(url);
  return { url, anonKey, serviceKey };
}

export function assertLocal(url: string) {
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && !host.endsWith(".localhost")) {
    throw new Error(`Refusing to touch ${host}: these scripts only run against the local Supabase stack.`);
  }
}

export function serviceClient(): SupabaseClient {
  const { url, serviceKey } = localStack();
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

export function must<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}
