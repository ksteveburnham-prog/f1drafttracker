import { createClient } from "@supabase/supabase-js";

// Two allowed setups: the local stack, or a production build made for the
// hosted 2027 project (Vercel sets VITE_SEASON=2027). Vite also loads .env,
// which still holds the 2026 project's keys, so anything else refuses to start.
const url = import.meta.env.VITE_SUPABASE_URL ?? "";
const key = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";
const hosted2027 = import.meta.env.PROD && import.meta.env.VITE_SEASON === "2027";
const SEASON_2026 = "rzwfqpzzucsdjzzrnfcf";

function hostOf(u) {
  try { return new URL(u).hostname; } catch { return ""; }
}
const host = hostOf(url);
const isLocal = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(host) || host.endsWith(".localhost");

export const supabaseConfigError = !host || !key
  ? "No Supabase URL or key. Run `npm run db:start` and `npm run env:local` to write .env.local for the local stack."
  : host.startsWith(SEASON_2026)
    ? "Refusing to start: this is the 2026 season's database. Run `npm run env:local`."
    : !isLocal && !hosted2027
      ? `Refusing to start: ${host} is not a local Supabase stack. Run \`npm run env:local\`.`
      : null;

export const supabase = supabaseConfigError ? null : createClient(url, key, { realtime: { params: { eventsPerSecond: 20 } } });
