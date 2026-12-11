// Writes .env.local for the Vite app from the running local Supabase stack.
//   npm run env:local
// .env.local is git-ignored and overrides .env (which holds the 2026 keys).
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localStack } from "./local-db";

const { url, anonKey } = localStack();
const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env.local");
writeFileSync(file, [
  "# Local Supabase stack for the 2027 prototype (written by npm run env:local).",
  "# Never point this at a hosted project.",
  `VITE_SUPABASE_URL=${url}`,
  `VITE_SUPABASE_ANON_KEY=${anonKey}`,
  "",
].join("\n"));
console.log(`Wrote .env.local → ${url}`);
