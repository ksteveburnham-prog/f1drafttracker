// The bot's view of the database: the local stack, or the hosted 2027 one.
//
// It uses the service key, because the website's key can't change anything
// without a signed-in player. That key normally skips the draft guards, so
// every request carries a header that keeps them on: the lock, the board
// being open and whose turn it is apply to Slack as they do to the website.
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { mapRows, TABLES } from "../src/lib/league-data";
import type { DraftOrder, Id } from "../src/rules";
import { localStack } from "../scripts/local-db";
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
  private readonly db: SupabaseClient;

  constructor({ url, serviceKey }: { url: string; serviceKey: string } = localStack()) {
    if (new URL(url).hostname.startsWith("rzwfqpzzucsdjzzrnfcf")) throw new Error("Refusing to start: that is the 2026 season's database.");
    this.db = createClient(url, serviceKey, { auth: { persistSession: false }, global: { headers: { "x-draft-guards": "on" } } });
  }

  async load() {
    const responses = await Promise.all(TABLES.map(t => this.db.from(t).select("*")));
    for (const r of responses) check(r.error);
    return mapRows(Object.fromEntries(TABLES.map((t, i) => [t, responses[i].data ?? []])));
  }

  /** Calls back after any change to the league, from the website or elsewhere. */
  onChange(callback: () => void) {
    this.db.channel("slack-bot-2027").on("postgres_changes", { event: "*", schema: "public" }, callback).subscribe();
  }

  async links() {
    const { data, error } = await this.db.from("slack_links").select("*");
    check(error);
    return (data ?? []).map(l => ({ playerId: l.player_id, slackUserId: l.slack_user_id }));
  }
  async link(playerId: Id, slackUserId: string) {
    check((await this.db.from("slack_links").insert({ player_id: playerId, slack_user_id: slackUserId })).error);
  }
  async unlink(slackUserId: string) {
    check((await this.db.from("slack_links").delete().eq("slack_user_id", slackUserId)).error);
  }

  async messages() {
    const { data, error } = await this.db.from("slack_messages").select("*");
    check(error);
    return (data ?? []).map(m => ({ raceId: m.race_id, key: m.key, channel: m.channel, ts: m.ts, isPrompt: m.is_prompt, content: m.content }));
  }
  async saveMessage(m: StoredMessage) {
    check((await this.db.from("slack_messages").upsert({
      race_id: m.raceId, key: m.key, channel: m.channel, ts: m.ts, is_prompt: m.isPrompt, content: m.content, updated_at: new Date().toISOString(),
    })).error);
  }
  async forgetMessages(channel: string) {
    check((await this.db.from("slack_messages").delete().eq("channel", channel).neq("key", "board")).error);
  }

  async startDraft(raceId: Id) {
    check((await this.db.from("races").update({ draft_started_at: new Date().toISOString() }).eq("id", raceId).is("draft_started_at", null)).error);
  }
  async addAnnouncement(raceId: Id, playerId: Id, constructorId: Id) {
    check((await this.db.from("active_constructor_declarations").insert({ race_id: raceId, player_id: playerId, constructor_id: constructorId })).error);
  }
  async fixOrder(raceId: Id, { order, reason }: DraftOrder) {
    check((await this.db.from("draft_orders").upsert(
      { race_id: raceId, first_player_id: order[0], second_player_id: order[1], third_player_id: order[2], reason },
      { onConflict: "race_id", ignoreDuplicates: true },
    )).error);
  }
  async addPicks(raceId: Id, playerId: Id, picks: { driverId: Id; pickNo: number }[]) {
    check((await this.db.from("drafts").insert(picks.map(p => ({ race_id: raceId, player_id: playerId, driver_id: p.driverId, pick_no: p.pickNo })))).error);
  }
}
