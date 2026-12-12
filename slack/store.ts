// The bot's view of the LOCAL database.
//
// Two keys on purpose. Picks and announcements go in with the anon key, the
// same as the website, so the database guards (lock, board open, right
// player) apply: the service key would skip them. The service key is only
// for the bot's own tables, which the website can't read.
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { mapRows, TABLES } from "../src/lib/league-data";
import type { DraftOrder, Id } from "../src/rules";
import { assertLocal, localStack } from "../scripts/local-db";
import type { League } from "./view";

export interface Link { playerId: Id; slackUserId: string }
export interface StoredMessage { raceId: Id; key: string; channel: string; ts: string; isPrompt: boolean; content: string }

export interface Store {
  load(): Promise<League>;
  links(): Promise<Link[]>;
  link(playerId: Id, slackUserId: string): Promise<void>;
  unlink(slackUserId: string): Promise<void>;
  messages(): Promise<StoredMessage[]>;
  saveMessage(m: StoredMessage): Promise<void>;
  forgetMessages(channel: string): Promise<void>;
  startDraft(raceId: Id): Promise<void>;
  addAnnouncement(raceId: Id, playerId: Id, constructorId: Id): Promise<void>;
  fixOrder(raceId: Id, order: DraftOrder): Promise<void>;
  /** One pick or two back to back; both are saved or neither is. */
  addPicks(raceId: Id, playerId: Id, picks: { driverId: Id; pickNo: number }[]): Promise<void>;
}

/** The database refused it because someone got there first. */
export class AlreadyTaken extends Error {}
/** A guard refused it; the message is written for players. */
export class Refused extends Error {}

export const contentHash = (message: unknown) => createHash("sha256").update(JSON.stringify(message)).digest("hex");

function check(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (error.code === "23505") throw new AlreadyTaken(error.message);
  if (error.code === "P0001") throw new Refused(error.message);
  throw new Error(error.message);
}

export class SupabaseStore implements Store {
  readonly anon: SupabaseClient;
  private readonly service: SupabaseClient;

  constructor({ url, anonKey, serviceKey } = localStack()) {
    assertLocal(url);
    const auth = { persistSession: false };
    this.anon = createClient(url, anonKey, { auth });
    this.service = createClient(url, serviceKey, { auth });
  }

  async load() {
    const responses = await Promise.all(TABLES.map(t => this.anon.from(t).select("*")));
    for (const r of responses) check(r.error);
    return mapRows(Object.fromEntries(TABLES.map((t, i) => [t, responses[i].data ?? []])));
  }

  /** Calls back after any change to the league, from the website or elsewhere. */
  onChange(callback: () => void) {
    this.anon.channel("slack-bot-2027").on("postgres_changes", { event: "*", schema: "public" }, callback).subscribe();
  }

  async links() {
    const { data, error } = await this.service.from("slack_links").select("*");
    check(error);
    return (data ?? []).map(l => ({ playerId: l.player_id, slackUserId: l.slack_user_id }));
  }
  async link(playerId: Id, slackUserId: string) {
    check((await this.service.from("slack_links").insert({ player_id: playerId, slack_user_id: slackUserId })).error);
  }
  async unlink(slackUserId: string) {
    check((await this.service.from("slack_links").delete().eq("slack_user_id", slackUserId)).error);
  }

  async messages() {
    const { data, error } = await this.service.from("slack_messages").select("*");
    check(error);
    return (data ?? []).map(m => ({ raceId: m.race_id, key: m.key, channel: m.channel, ts: m.ts, isPrompt: m.is_prompt, content: m.content }));
  }
  async saveMessage(m: StoredMessage) {
    check((await this.service.from("slack_messages").upsert({
      race_id: m.raceId, key: m.key, channel: m.channel, ts: m.ts, is_prompt: m.isPrompt, content: m.content, updated_at: new Date().toISOString(),
    })).error);
  }
  async forgetMessages(channel: string) {
    check((await this.service.from("slack_messages").delete().eq("channel", channel).neq("key", "board")).error);
  }

  async startDraft(raceId: Id) {
    check((await this.anon.from("races").update({ draft_started_at: new Date().toISOString() }).eq("id", raceId).is("draft_started_at", null)).error);
  }
  async addAnnouncement(raceId: Id, playerId: Id, constructorId: Id) {
    check((await this.anon.from("active_constructor_declarations").insert({ race_id: raceId, player_id: playerId, constructor_id: constructorId })).error);
  }
  async fixOrder(raceId: Id, { order, reason }: DraftOrder) {
    check((await this.anon.from("draft_orders").upsert(
      { race_id: raceId, first_player_id: order[0], second_player_id: order[1], third_player_id: order[2], reason },
      { onConflict: "race_id", ignoreDuplicates: true },
    )).error);
  }
  async addPicks(raceId: Id, playerId: Id, picks: { driverId: Id; pickNo: number }[]) {
    check((await this.anon.from("drafts").insert(picks.map(p => ({ race_id: raceId, player_id: playerId, driver_id: p.driverId, pick_no: p.pickNo })))).error);
  }
}
