// The draft bot. It never holds draft state: every action re-reads the
// league, checks it through src/rules, writes, then brings every Slack
// message for the race into line with the database. Website changes take the
// same route, so the two can be used side by side.
//
// It only records what a player clicks; it never picks for anyone.
import { nextRace } from "../src/lib/league-data";
import { draftPool, startBlockedReason, type Id, type Race } from "../src/rules";
import * as blocks from "./blocks";
import type { Chosen, Message } from "./blocks";
import { AlreadyTaken, contentHash, Refused, type Link, type Store, type StoredMessage } from "./store";
import { announceOptions, draftView, provisionalOrder, setupDone, type DraftView, type League } from "./view";

export interface SlackApi {
  post(channel: string, message: Message): Promise<{ channel: string; ts: string }>;
  update(channel: string, ts: string, message: Message): Promise<void>;
  openDm(userId: string): Promise<string>;
}

/** A Slack API error code such as "message_not_found", if that's what it is. */
export const slackErrorCode = (e: unknown): string | undefined => (e as { data?: { error?: string } })?.data?.error;

interface Desired { key: string; playerId: Id; prompt: boolean; message: Message; replaced?: Message }

export class DraftBot {
  private queue: Promise<unknown> = Promise.resolve();
  private dms = new Map<string, string>();
  private chosen = new Map<string, Chosen>(); // picked from a list, not locked in

  constructor(
    private store: Store, private slack: SlackApi,
    private now: () => number = Date.now, private log: (message: string) => void = console.error,
  ) {}

  /** One thing at a time, so two clicks can't both see the same turn. */
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => {});
    return result;
  }

  // ── Commands ── (each returns a private reply)

  /** The commissioner opens the next race's draft and puts its board here. */
  start(userId: string, channel: string): Promise<string> {
    return this.serial(async () => {
      const next = await this.nextDraft();
      if (typeof next === "string") return next;
      const { league, race } = next;
      const boss = league.players.find(p => p.isCommissioner);
      const me = (await this.store.links()).find(l => l.slackUserId === userId)?.playerId;
      if (!boss || me !== boss.id) return `Only ${boss?.name ?? "the commissioner"} can start the draft.${me ? "" : " If that's you, use `/draft join` first."}`;
      if (race.draftStartedAt) return `The ${race.name} draft has already started. Use \`/draft\` to move its board here.`;
      const blocked = startBlockedReason(race, league.races, this.now());
      if (blocked) return blocked;
      // Board first: if the bot can't post here, nothing has started.
      const refused = await this.postBoard(league, race.id, channel);
      if (refused) return refused;
      await this.store.startDraft(race.id);
      await this.syncRace(await this.store.load(), race.id);
      return `Started the ${race.name} draft. Everyone who has joined has a private message asking for their active constructor.`;
    });
  }

  /** Anyone can bring a started draft's board to where they are. */
  showBoard(channel: string): Promise<string> {
    return this.serial(async () => {
      const next = await this.nextDraft();
      if (typeof next === "string") return next;
      const { league, race } = next;
      if (!race.draftStartedAt) return `The ${race.name} draft hasn't started. ${league.players.find(p => p.isCommissioner)?.name ?? "The commissioner"} starts it with \`/draft start\` or on the website.`;
      const refused = await this.postBoard(league, race.id, channel);
      if (refused) return refused;
      await this.syncRace(league, race.id);
      return `The ${race.name} draft board is here now.`;
    });
  }

  private async nextDraft(): Promise<string | { league: League; race: Race }> {
    const league = await this.store.load();
    const race = nextRace(league.races) as Race | null;
    if (!race) return "There are no races left to draft.";
    if (!setupDone(league)) return "Season setup isn't finished: the karting qualifier and the constructor draft come first.";
    return { league, race };
  }

  /** Returns a reply if Slack won't let the bot post in this channel. */
  private async postBoard(league: League, raceId: Id, channel: string): Promise<string | null> {
    const view = draftView(league, raceId, this.now())!;
    const old = (await this.store.messages()).find(m => m.raceId === raceId && m.key === "board");
    const card = blocks.boardCard(view, mentions(await this.store.links()));
    let posted;
    try {
      posted = await this.slack.post(channel, card);
    } catch (e) {
      if (["not_in_channel", "channel_not_found"].includes(slackErrorCode(e) ?? "")) return "I can't post here yet. Type `/invite` in this channel and add this app, then try again.";
      throw e;
    }
    await this.store.saveMessage({ raceId, key: "board", ...posted, isPrompt: false, content: contentHash(card) });
    if (old) await this.attempt("retire the old board", () => this.slack.update(old.channel, old.ts, blocks.movedCard(view)));
    return null;
  }

  joinPrompt(userId: string): Promise<string | Message> {
    return this.serial(async () => {
      const [league, links] = [await this.store.load(), await this.store.links()];
      const mine = links.find(l => l.slackUserId === userId);
      if (mine) return `You're already in as ${playerName(league, mine.playerId)}. Use \`/draft leave\` first to change that.`;
      const free = league.players.filter(p => !links.some(l => l.playerId === p.id));
      return free.length ? blocks.joinPrompt(free) : "All three players have already joined.";
    });
  }

  join(userId: string, playerId: Id): Promise<string> {
    return this.serial(async () => {
      const league = await this.store.load();
      const name = playerName(league, playerId);
      try {
        await this.store.link(playerId, userId);
      } catch (e) {
        if (e instanceof AlreadyTaken) return `That didn't work: either ${name} has already joined, or you're in as someone else. Try \`/draft join\` again.`;
        throw e;
      }
      await this.syncEverything();
      return `You're in as ${name}. I'll message you when there's something to do.`;
    });
  }

  leave(userId: string): Promise<string> {
    return this.serial(async () => {
      const links = await this.store.links();
      if (!links.some(l => l.slackUserId === userId)) return "You hadn't joined.";
      const dm = await this.dm(userId);
      for (const m of (await this.store.messages()).filter(m => m.channel === dm && m.isPrompt)) {
        await this.attempt("close a prompt", () => this.slack.update(m.channel, m.ts, blocks.leftMessage));
      }
      await this.store.forgetMessages(dm);
      await this.store.unlink(userId);
      await this.syncEverything();
      return "You've left. You can still announce and pick on the website.";
    });
  }

  // ── Buttons ── (return a private reply when refused, null when done)

  announce(userId: string, raceId: Id, constructorId: Id): Promise<string | null> {
    return this.act(userId, raceId, async (view, playerId) => {
      if (view.stage !== "announcing") return closedReason(view, "Announcements are closed");
      const mine = view.players.find(p => p.id === playerId)!;
      if (mine.active) return `You've already announced ${mine.active.name} for ${view.race.name}.`;
      const option = announceOptions(view, playerId).find(o => o.constructorId === constructorId);
      if (!option) return "That isn't one of your constructors.";
      if (!option.allowed) return `${option.name} is used up: it has been active for all ${option.used} of its races. Announce your other constructor.`;
      await this.store.addAnnouncement(raceId, playerId, constructorId);
      const after = await this.store.load();
      if (draftView(after, raceId, this.now())!.players.every(p => p.active)) await this.fixOrder(after, view.race);
      return null;
    });
  }

  /** `chosen` is one driver, or two for back-to-back picks. */
  pick(userId: string, raceId: Id, pickNo: number, chosen: Chosen): Promise<string | null> {
    return this.act(userId, raceId, async (view, playerId) => {
      const refused = this.notYourTurn(view, playerId, pickNo);
      if (refused) return refused;
      const [first, second] = chosen;
      if (!first) return second ? `Choose a driver for pick ${pickNo} as well: it comes first.` : "Choose a driver first, then press Lock in.";
      if (first === second) return "You chose the same driver twice. Change one of them.";
      const { league } = view;
      const pool = draftPool(raceId, league.drivers, league.overrides, league.picks);
      const picks = view.clock.flatMap((s, i) => (chosen[i] ? [{ pickNo: s.pickNo, driverId: chosen[i]! }] : []));
      for (const p of picks) {
        if (!pool.some(d => d.id === p.driverId)) return `${league.drivers.find(d => d.id === p.driverId)?.name ?? "That driver"} isn't available. Choose someone else.`;
      }
      if (!view.orderFixed) await this.fixOrder(league, view.race);
      await this.store.addPicks(raceId, playerId, picks);
      this.chosen.delete(blocks.pickBlockId(raceId, pickNo));
      return null;
    });
  }

  /** Choosing from a list saves nothing; it only puts the driver's name in
   * the Lock in question. `index` is which list: 0, or 1 for back to back. */
  choose(userId: string, raceId: Id, pickNo: number, index: number, driverId: Id | null): Promise<void> {
    return this.serial(async () => {
      const view = draftView(await this.store.load(), raceId, this.now());
      const playerId = (await this.store.links()).find(l => l.slackUserId === userId)?.playerId;
      if (!view?.next || !playerId || this.notYourTurn(view, playerId, pickNo)) return;
      const key = blocks.pickBlockId(raceId, pickNo);
      const chosen = [...(this.chosen.get(key) ?? [null, null])];
      chosen[index] = driverId;
      this.chosen.set(key, chosen);
      const row = (await this.store.messages()).find(m => m.raceId === raceId && m.key === `pick:${pickNo}`);
      if (row?.isPrompt) await this.slack.update(row.channel, row.ts, blocks.pickPrompt(view, chosen));
    });
  }

  /** Not queued: Slack only allows three seconds to open a window. */
  async boardModal(raceId: Id) {
    const view = draftView(await this.store.load(), raceId, this.now());
    return view && blocks.boardModal(view);
  }

  private act(userId: string, raceId: Id, work: (view: DraftView, playerId: Id) => Promise<string | null>): Promise<string | null> {
    return this.serial(async () => {
      const playerId = (await this.store.links()).find(l => l.slackUserId === userId)?.playerId;
      if (!playerId) return "You haven't joined the draft. Use `/draft join` first.";
      const view = draftView(await this.store.load(), raceId, this.now());
      if (!view) return "That race isn't in the calendar any more.";
      let reply: string | null;
      try {
        reply = await work(view, playerId);
      } catch (e) {
        if (e instanceof AlreadyTaken) reply = "Someone got there first, so nothing was saved. I've refreshed the board.";
        else if (e instanceof Refused) reply = `${e.message}. Nothing was saved.`;
        else throw e;
      }
      // Saved or refused, show what's true now. A Slack hiccup here must not
      // look like a failed pick; the next sync tries again.
      await this.attempt("refresh the messages", async () => this.syncRace(await this.store.load(), raceId));
      return reply;
    });
  }

  private notYourTurn(view: DraftView, playerId: Id, pickNo: number): string | null {
    if (!view.next) return closedReason(view, "The draft isn't open");
    if (view.next.pickNo === pickNo && view.next.playerId === playerId) return null;
    const slot = view.slots.find(s => s.pickNo === pickNo);
    if (slot?.driver) return `Pick ${pickNo} is already in: ${slot.driver.name}.`;
    return `It's ${playerName(view.league, view.next.playerId)}'s turn: pick ${view.next.pickNo}.`;
  }

  private async fixOrder(league: League, race: Race) {
    const order = provisionalOrder(league, race);
    if (!order) throw new Refused("The pick order can't be set until the karting result is in");
    await this.store.fixOrder(race.id, order);
  }

  // ── Keeping Slack in line with the database ──

  sync(): Promise<void> {
    return this.serial(() => this.syncEverything());
  }

  private async syncEverything() {
    let boards = (await this.store.messages()).filter(m => m.key === "board");
    if (!boards.length) return;
    const league = await this.store.load();
    // Started on the website: put the board where the last one went.
    const race = nextRace(league.races) as Race | null;
    if (race && !boards.some(b => b.raceId === race.id) && draftView(league, race.id, this.now())!.stage === "announcing") {
      const round = (id: Id) => league.races.find(r => r.id === id)?.round ?? 0;
      const last = boards.reduce((a, b) => (round(b.raceId) > round(a.raceId) ? b : a));
      await this.attempt("post the new board", async () => {
        const refused = await this.postBoard(league, race.id, last.channel);
        if (refused) this.log(`Couldn't post the ${race.name} board in the last channel used.`);
      });
      boards = (await this.store.messages()).filter(m => m.key === "board");
    }
    for (const b of boards) await this.attempt("refresh a draft", () => this.syncRace(league, b.raceId));
  }

  private async syncRace(league: League, raceId: Id) {
    const view = draftView(league, raceId, this.now());
    const rows = new Map((await this.store.messages()).filter(m => m.raceId === raceId).map(m => [m.key, m]));
    const board = rows.get("board");
    if (!view || !board) return; // not started in Slack
    const links = await this.store.links();

    const card = blocks.boardCard(view, mentions(links));
    if (board.content !== contentHash(card)) {
      await this.attempt("update the board", () => this.edit(board, card, false));
    }
    for (const want of desiredMessages(view, rows)) {
      const user = links.find(l => l.playerId === want.playerId)?.slackUserId;
      if (user) await this.attempt(`message ${playerName(league, want.playerId)}`, () => this.place(raceId, rows.get(want.key), want, user));
    }
  }

  /** A new question is a new message, so Slack notifies the player.
   * Everything else edits the message that's already there. */
  private async place(raceId: Id, row: StoredMessage | undefined, want: Desired, user: string) {
    const content = contentHash(want.message);
    if (row?.content === content && row.isPrompt === want.prompt) return;
    if (want.prompt && !row?.isPrompt) {
      const posted = await this.slack.post(await this.dm(user), want.message);
      await this.store.saveMessage({ raceId, key: want.key, ...posted, isPrompt: true, content });
      if (row && want.replaced) await this.attempt("retire an old prompt", () => this.slack.update(row.channel, row.ts, want.replaced!));
    } else if (row) {
      await this.edit(row, want.message, want.prompt);
    }
  }

  private async edit(row: StoredMessage, message: Message, isPrompt: boolean) {
    let at = { channel: row.channel, ts: row.ts };
    try {
      await this.slack.update(row.channel, row.ts, message);
    } catch (e) {
      if (slackErrorCode(e) !== "message_not_found") throw e;
      // Someone deleted it. Only an open question is worth sending again.
      if (isPrompt) at = await this.slack.post(row.channel, message);
    }
    await this.store.saveMessage({ ...row, ...at, isPrompt, content: contentHash(message) });
  }

  private async dm(userId: string) {
    if (!this.dms.has(userId)) this.dms.set(userId, await this.slack.openDm(userId));
    return this.dms.get(userId)!;
  }

  /** One message failing shouldn't stop the others. Its stored content is
   * unchanged, so the next sync retries it. */
  private async attempt(what: string, work: () => Promise<unknown>) {
    try { await work(); } catch (e) { this.log(`Couldn't ${what}: ${slackErrorCode(e) ?? (e as Error).message}`); }
  }
}

/** Every private message a race should have, given what's already been sent. */
function desiredMessages(view: DraftView, rows: ReadonlyMap<string, StoredMessage>): Desired[] {
  const out: Desired[] = [];
  const add = (key: string, playerId: Id, prompt: boolean, message: Message, replaced?: Message) => {
    if (prompt || rows.has(key)) out.push({ key, playerId, prompt, message, replaced });
  };
  for (const p of view.players) {
    const key = `announce:${p.id}`;
    if (p.active) add(key, p.id, false, blocks.announceDone(view, p.id));
    else if (view.stage === "announcing") add(key, p.id, true, blocks.announcePrompt(view, p.id));
    else add(key, p.id, false, blocks.closedAnnounce(view));
  }
  // Answers before the next question, so a player's messages read in order.
  for (const slot of view.slots) {
    const key = `pick:${slot.pickNo}`;
    // No message of its own means a back-to-back pick was made with this one.
    const after = view.slots[slot.pickNo];
    const pair = after?.driver && after.playerId === slot.playerId && !rows.has(`pick:${after.pickNo}`) ? after : null;
    if (slot.driver) add(key, slot.playerId, false, blocks.pickDone(view, slot, pair));
    else if (slot.pickNo === view.next?.pickNo) add(key, slot.playerId, true, blocks.pickPrompt(view), blocks.pickReopened(slot));
    else if (view.stage === "locked" || view.stage === "cancelled") add(key, slot.playerId, false, blocks.closedPick(view, slot));
    else add(key, slot.playerId, false, blocks.pickOnHold(slot));
  }
  return out;
}

function closedReason(view: DraftView, otherwise: string): string {
  if (view.stage === "locked") return `The ${view.race.name} draft is locked.`;
  if (view.stage === "cancelled") return `${view.race.name} is cancelled.`;
  if (view.stage === "complete") return `The ${view.race.name} draft is finished.`;
  if (view.stage === "not-started") return `The ${view.race.name} draft hasn't started yet.`;
  if (view.stage === "announcing") return "The board isn't open yet: not everyone has announced.";
  return `${otherwise} for ${view.race.name}.`;
}

const playerName = (league: League, id: Id) => league.players.find(p => p.id === id)?.name ?? "that player";
const mentions = (links: Link[]) => new Map(links.map(l => [l.playerId, l.slackUserId]));
