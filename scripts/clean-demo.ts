// Removes the demo state, leaving the base seed (players, constructors,
// grid, calendar, settings). Used by seed:clean and seed:demo.
import type { SupabaseClient } from "@supabase/supabase-js";
import { must } from "./local-db";

const ALL = "00000000-0000-0000-0000-000000000000";

export async function cleanDemo(db: SupabaseClient) {
  // Unlock every race first so the draft guards let history be removed.
  must(await db.from("races").update({ draft_unlocked: true }).neq("id", ALL), "unlock races");
  for (const table of ["drafts", "draft_orders", "active_constructor_declarations", "race_results", "race_driver_overrides", "slack_messages"]) {
    must(await db.from(table).delete().neq("race_id", ALL), `clear ${table}`);
  }
  must(await db.from("player_constructors").delete().neq("player_id", ALL), "clear constructor draft");
  must(await db.from("karting_results").delete().neq("player_id", ALL), "clear karting");
  must(await db.from("constructor_standings").delete().neq("constructor_id", ALL), "clear standings");
  must(await db.from("settings").delete().eq("key", "karting_choice"), "clear karting choice");
  must(await db.from("races").update({
    status: "scheduled", draft_unlocked: false, draft_started_at: null, replay_meeting_key: null, openf1_meeting_key: null,
    results_source: null, results_updated_at: null,
  }).neq("id", ALL), "reset races");
}
