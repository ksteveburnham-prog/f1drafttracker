// Starts the Slack draft bot.   npm run slack
// Uses the local stack, unless BOT_SUPABASE_URL and BOT_SUPABASE_SERVICE_KEY
// are set (the hosted bot). Setup: docs/slack-draft.md, docs/hosting.md
import { existsSync } from "node:fs";
import { createSlackApp } from "./app";
import { SupabaseStore } from "./store";

function config() {
  if (existsSync(".env.slack")) process.loadEnvFile(".env.slack");
  const botToken = process.env.SLACK_BOT_TOKEN ?? "", appToken = process.env.SLACK_APP_TOKEN ?? "";
  if (!botToken.startsWith("xoxb-") || !appToken.startsWith("xapp-")) {
    console.error("Slack isn't set up yet. Put SLACK_BOT_TOKEN (starts xoxb-) and SLACK_APP_TOKEN (starts xapp-) in .env.slack.\nSteps: docs/slack-draft.md");
    process.exit(1);
  }
  return { botToken, appToken };
}

const tokens = config();
const url = process.env.BOT_SUPABASE_URL, serviceKey = process.env.BOT_SUPABASE_SERVICE_KEY;
if (!!url !== !!serviceKey) {
  console.error("Set both BOT_SUPABASE_URL and BOT_SUPABASE_SERVICE_KEY, or neither to use the local database.");
  process.exit(1);
}
const store = url && serviceKey ? new SupabaseStore({ url, serviceKey }) : new SupabaseStore();
const { app, bot } = createSlackApp(store, tokens);
const sync = () => bot.sync().catch(e => console.error("Sync failed:", (e as Error).message));

await app.start();
await sync(); // catch up on anything that changed while the bot was off

// Website changes show up straight away; the timer closes prompts at the lock
// and retries anything Slack refused.
let timer: ReturnType<typeof setTimeout>;
store.onChange(() => { clearTimeout(timer); timer = setTimeout(sync, 200); });
setInterval(sync, 30_000);

console.log(`The Slack draft bot is running against ${url ? "the hosted" : "the local"} database. Press Ctrl+C to stop it.`);
