import { createClient } from "@supabase/supabase-js";

// The 2027 prototype must only ever talk to the LOCAL Supabase stack (brief
// §0 rules 2–4). Vite also loads .env, which still holds the 2026 project's
// keys, so a missing .env.local would otherwise point this app at the live
// 2026 database. Refuse to start unless the URL is on this machine.
const url = import.meta.env.VITE_SUPABASE_URL ?? "";
const key = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

function isLocal(u) {
  try {
    const host = new URL(u).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1" || host.endsWith(".localhost");
  } catch {
    return false;
  }
}

export const supabaseConfigError = !url || !key
  ? "No Supabase URL or key. Run `npm run db:start` and `npm run env:local` to write .env.local for the local stack."
  : !isLocal(url)
    ? `Refusing to start: VITE_SUPABASE_URL (${new URL(url).hostname}) is not a local Supabase stack. The 2027 prototype only runs against localhost — run \`npm run env:local\`.`
    : null;

export const supabase = supabaseConfigError ? null : createClient(url, key, { realtime: { params: { eventsPerSecond: 20 } } });
