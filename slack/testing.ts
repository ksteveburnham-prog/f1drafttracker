// Test doubles: an in-memory league with the database's main guards, and a
// Slack that keeps messages and rejects anything outside Block Kit's limits.
import { mapRows } from "../src/lib/league-data";
import { snakeSeat, type DraftOrder, type Id } from "../src/rules";
import type { Message } from "./blocks";
import type { SlackApi } from "./bot";
import { AlreadyTaken, Refused, type Link, type Store, type StoredMessage } from "./store";
import type { League } from "./view";

const TEAMS: Record<string, string[]> = {
  Mercedes: ["Antonelli", "Russell"], Ferrari: ["Hamilton", "Leclerc"], "Red Bull": ["Verstappen", "Hadjar"], McLaren: ["Norris", "Piastri"],
  "Racing Bulls": ["Lawson", "Lindblad"], Alpine: ["Gasly", "Colapinto"], Haas: ["Bearman", "Camara"], Audi: ["Hulkenberg", "Bortoleto"],
  Williams: ["Sainz", "Albon"], "Aston Martin": ["Alonso", "Stroll"], Cadillac: ["Perez", "Bottas"],
};
const OWNED: [string, string][] = [["Trevor", "McLaren"], ["Steve", "Mercedes"], ["Christine", "Ferrari"], ["Christine", "Red Bull"], ["Steve", "Haas"], ["Trevor", "Williams"]];

type Row = Record<string, any>;
export const LOCK = Date.parse("2027-03-12T15:30:00Z");

/** IDs are just lower-case names: "steve", "mclaren", "piastri", "r1". */
export const id = (name: string) => name.toLowerCase().replace(/ /g, "-");

export class MemoryStore implements Store {
  now = LOCK - 3 * 86_400_000;
  linked: Link[] = [];
  sent: StoredMessage[] = [];
  raw: Record<string, Row[]> = {
    players: ["Steve", "Trevor", "Christine"].map((name, seat) => ({ id: id(name), name, seat, is_commissioner: name === "Steve" })),
    constructors: Object.keys(TEAMS).map(name => ({ id: id(name), name, color: "#fff" })),
    drivers: [
      ...Object.entries(TEAMS).flatMap(([team, names]) => names.map(name => ({
        id: id(name), name, constructor_id: id(team), active: true, is_substitute: false, scoring_rule: name === "Stroll" ? "stroll" : null,
      }))),
      { id: "tsunoda", name: "Tsunoda", constructor_id: null, active: false, is_substitute: true, scoring_rule: "double_sub" },
    ],
    // Four races, so each constructor can be active twice.
    races: [1, 2, 3, 4].map(round => ({
      id: `r${round}`, round, name: round === 1 ? "Bahrain" : `Race ${round}`, race_at: new Date(LOCK + round * 7 * 86_400_000).toISOString(),
      draft_lock_at: new Date(LOCK + (round - 1) * 7 * 86_400_000).toISOString(), status: "scheduled", draft_unlocked: false, draft_started_at: null,
    })),
    // Race 1 pick order works out as Christine, Steve, Trevor.
    karting_results: [["Trevor", 1], ["Christine", 2], ["Steve", 3]].map(([p, rank]) => ({ player_id: id(p as string), rank })),
    settings: [{ key: "karting_choice", value: "constructor" }],
    player_constructors: OWNED.map(([p, c], i) => ({ player_id: id(p), constructor_id: id(c), pick_no: i + 1 })),
    race_driver_overrides: [], active_constructor_declarations: [], draft_orders: [], drafts: [],
  };

  race(raceId: Id) { return this.raw.races.find(r => r.id === raceId)!; }
  async load() { return structuredClone(mapRows(this.raw)) as League; }
  async links() { return [...this.linked]; }
  async link(playerId: Id, slackUserId: string) {
    if (this.linked.some(l => l.playerId === playerId || l.slackUserId === slackUserId)) throw new AlreadyTaken();
    this.linked.push({ playerId, slackUserId });
  }
  async unlink(user: string) { this.linked = this.linked.filter(l => l.slackUserId !== user); }
  async messages() { return this.sent.map(m => ({ ...m })); }
  async saveMessage(m: StoredMessage) { this.sent = [...this.sent.filter(x => x.raceId !== m.raceId || x.key !== m.key), m]; }
  async forgetMessages(channel: string) { this.sent = this.sent.filter(m => m.channel !== channel || m.key === "board"); }

  private guardLock(raceId: Id) {
    const r = this.race(raceId);
    if (!r.draft_started_at) throw new Refused(`The commissioner hasn't started the ${r.name} draft yet`);
    if (!r.draft_unlocked && this.now >= Date.parse(r.draft_lock_at)) throw new Refused(`The ${r.name} draft locked`);
  }
  async startDraft(raceId: Id) { this.race(raceId).draft_started_at ??= new Date(this.now).toISOString(); }
  async addAnnouncement(race_id: Id, player_id: Id, constructor_id: Id) {
    this.guardLock(race_id);
    const rows = this.raw.active_constructor_declarations;
    if (rows.some(d => d.race_id === race_id && d.player_id === player_id)) throw new AlreadyTaken();
    rows.push({ race_id, player_id, constructor_id });
  }
  async fixOrder(race_id: Id, { order, reason }: DraftOrder) {
    if (this.raw.draft_orders.some(o => o.race_id === race_id)) return;
    this.raw.draft_orders.push({ race_id, first_player_id: order[0], second_player_id: order[1], third_player_id: order[2], reason });
  }
  async addPicks(race_id: Id, player_id: Id, picks: { driverId: Id; pickNo: number }[]) {
    this.guardLock(race_id);
    const o = this.raw.draft_orders.find(x => x.race_id === race_id)!;
    for (const { driverId, pickNo } of picks) {
      if ([o.first_player_id, o.second_player_id, o.third_player_id][snakeSeat(pickNo)] !== player_id) throw new Refused(`Pick ${pickNo} belongs to another player`);
      if (this.raw.drafts.some(d => d.race_id === race_id && (d.driver_id === driverId || d.pick_no === pickNo))) throw new AlreadyTaken();
    }
    for (const { driverId, pickNo } of picks) this.raw.drafts.push({ id: `${race_id}:${pickNo}`, race_id, player_id, driver_id: driverId, pick_no: pickNo });
  }
  undoLastPick() { this.raw.drafts.pop(); }
}

export class FakeSlack implements SlackApi {
  log: { kind: "post" | "update"; channel: string; ts: string }[] = [];
  channels = new Map<string, Map<string, Message>>();
  private clock = 0;

  async post(channel: string, message: Message) {
    checkMessage(message);
    const ts = `${++this.clock}.0`;
    if (!this.channels.has(channel)) this.channels.set(channel, new Map());
    this.channels.get(channel)!.set(ts, message);
    this.log.push({ kind: "post", channel, ts });
    return { channel, ts };
  }
  async update(channel: string, ts: string, message: Message) {
    checkMessage(message);
    if (!this.channels.get(channel)?.has(ts)) throw slackError("message_not_found");
    this.channels.get(channel)!.set(ts, message);
    this.log.push({ kind: "update", channel, ts });
  }
  async openDm(userId: string) { return `D-${userId}`; }

  all(channel: string) { return [...(this.channels.get(channel)?.values() ?? [])]; }
  last(channel: string) { return this.all(channel).at(-1)!; }
}

export const slackError = (code: string) => Object.assign(new Error(code), { data: { ok: false, error: code } });

/** Everything readable in a message, for assertions. */
export const read = (m: { blocks: unknown[] }) => JSON.stringify(m.blocks);

/** Block Kit's documented limits; Slack refuses a message that breaks one. */
export function checkMessage({ text, blocks }: { text?: string; blocks: unknown[] }) {
  const fail = (why: string) => { throw new Error(`Invalid Block Kit: ${why}`); };
  const within = (s: string, max: number, what: string) => { if (!s || s.length > max) fail(`${what} is ${s?.length ?? 0} characters (1–${max})`); };
  if (text !== undefined) within(text, 4000, "notification text");
  if (!blocks.length || blocks.length > 50) fail("1–50 blocks");
  for (const b of blocks as Row[]) {
    if (b.type === "header") within(b.text.text, 150, "header");
    if (b.type === "section") within(b.text.text, 3000, "section");
    if (b.type === "context") { if (!b.elements.length || b.elements.length > 10) fail("context elements"); b.elements.forEach((e: Row) => within(e.text, 3000, "context")); }
    if (b.type !== "actions") continue;
    within(b.block_id, 255, "block_id");
    if (!b.elements.length || b.elements.length > 25) fail("1–25 actions");
    if (new Set(b.elements.map((e: Row) => e.action_id)).size !== b.elements.length) fail("action_ids must be unique in a block");
    for (const e of b.elements) {
      within(e.action_id, 255, "action_id");
      if (e.type === "button") { within(e.text.text, 75, "button"); within(e.value, 2000, "button value"); }
      if (e.confirm) { within(e.confirm.title.text, 100, "confirm title"); within(e.confirm.text.text, 300, "confirm text"); within(e.confirm.confirm.text, 30, "confirm"); within(e.confirm.deny.text, 30, "deny"); }
      if (e.type === "static_select") {
        within(e.placeholder.text, 150, "placeholder");
        if (!e.option_groups.length || e.option_groups.length > 100) fail("option groups");
        for (const g of e.option_groups) {
          within(g.label.text, 75, "group label");
          if (!g.options.length || g.options.length > 100) fail("1–100 options in a group");
          for (const o of g.options) { within(o.text.text, 75, "option"); within(o.value, 150, "option value"); }
        }
        const options = e.option_groups.flatMap((g: Row) => g.options);
        if (e.initial_option && !options.some((o: Row) => JSON.stringify(o) === JSON.stringify(e.initial_option))) fail("initial_option must match an option");
      }
    }
  }
}
