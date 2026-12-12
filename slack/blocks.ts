// Every Slack message the bot sends, as Block Kit. Pure functions of the
// draft view, so the same state always produces the same message.
import type { types } from "@slack/bolt";
import { orderReasonText } from "../src/lib/league-data";
import type { Id, Race } from "../src/rules";
import { announceOptions, pickOptions, type DraftView, type SlotView } from "./view";

type KnownBlock = types.KnownBlock;
type ModalView = types.ModalView;

export interface Message { text: string; blocks: KnownBlock[] } // text = the notification
export type Mentions = ReadonlyMap<Id, string>; // player → Slack user ID

/** Slack treats & < > as markup. */
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const plain = (text: string) => ({ type: "plain_text" as const, text });
const section = (text: string): KnownBlock => ({ type: "section", text: { type: "mrkdwn", text } });
const context = (...lines: string[]): KnownBlock => ({ type: "context", elements: lines.map(text => ({ type: "mrkdwn" as const, text })) });

const raceTitle = (race: Race) => `${race.name}, round ${race.round}`;
const simple = (text: string, ...ctx: string[]): Message => ({ text: text.replace(/[*_]/g, ""), blocks: [section(text), ...(ctx.length ? [context(...ctx)] : [])] });

/** Shown in each reader's own time zone, with UTC as the fallback. */
function slackTime(iso: string): string {
  const d = new Date(iso);
  return `<!date^${Math.floor(d.getTime() / 1000)}^{date_short_pretty} at {time}|${d.toISOString().slice(0, 16).replace("T", " ")} UTC>`;
}

function lockLine(view: DraftView): string {
  if (view.race.draftUnlocked) return "Unlocked in Settings, so the lock time doesn't apply";
  return `${view.stage === "locked" ? "Locked" : "Locks"} ${slackTime(view.race.draftLockAt)}`;
}

const nameOf = (view: DraftView, id: Id) => esc(view.players.find(p => p.id === id)?.name ?? "?");
export const commissionerName = (view: DraftView) => esc(view.league.players.find(p => p.isCommissioner)?.name ?? "The commissioner");
const boostNote = (s: SlotView) => (s.boosted ? " · _boosted_" : "");
const pickLine = (view: DraftView, s: SlotView, right: string) => `\`${String(s.pickNo).padStart(2)}\`  *${nameOf(view, s.playerId)}*  ${right}`;

// ── The channel card (everyone) ──

export function boardCard(view: DraftView, mentions: Mentions): Message {
  const who = (id: Id) => (mentions.has(id) ? `<@${mentions.get(id)}>` : `*${nameOf(view, id)}*`);
  const title = `Draft board — ${raceTitle(view.race)}`;
  const blocks: KnownBlock[] = [{ type: "header", text: plain(title) }];
  const done = view.slots.filter(s => s.driver);
  const missing = view.slots.length - done.length;
  const reason = view.order ? esc(orderReasonText(view.order.reason, view.players.find(p => p.id === view.order!.order[0])?.name ?? "?", false)) : null;

  if (view.stage === "cancelled") {
    return { text: `${raceTitle(view.race)} is cancelled, so there's no draft.`, blocks: [...blocks, section("This race is cancelled, so there's no draft.")] };
  }
  blocks.push(context([reason, lockLine(view)].filter(Boolean).join(" · ")));

  if (view.stage === "not-started") {
    return { text: `${title}: not started`, blocks: [...blocks, section(`Not started yet. ${commissionerName(view)} starts it with \`/draft start\` or on the website.`)] };
  }

  const waiting = view.players.filter(p => !p.active);
  if (waiting.length) {
    const locked = view.stage === "locked";
    blocks.push(
      section(`*Active constructors*\n${view.players.map(p => `*${esc(p.name)}*  ${p.active ? esc(p.active.name) : locked ? "never announced" : "not announced yet"}`).join("\n")}`),
      { type: "divider" },
      section(locked
        ? "The draft locked before everyone announced, so nobody could pick. Every missing pick scores 0."
        : `Waiting for ${list(waiting.map(p => who(p.id)))}. The board opens when all three have announced.`),
    );
    if (!locked) blocks.push(...notJoined(view, waiting.map(p => p.id), mentions, "announce"));
    return { text: locked ? `${title}: locked` : `${title}: waiting for ${list(waiting.map(p => p.name))} to announce`, blocks };
  }

  blocks.push(context(`Active constructors: ${view.players.map(p => `${esc(p.name)} — ${esc(p.active!.name)}`).join(" · ")}`), { type: "divider" });
  const lines = done.map(s => pickLine(view, s, `${esc(s.driver!.name)}${boostNote(s)}`));
  if (view.next) lines.push(pickLine(view, view.next, `${who(view.next.playerId)}, you're on the clock${view.clock[1] ? ` for picks ${view.clock[0].pickNo} and ${view.clock[1].pickNo}` : ""}`));
  if (lines.length) blocks.push(section(lines.join("\n")));

  if (view.stage === "complete") {
    blocks.push(context("All 21 picks are in."));
    return { text: `${title}: all 21 picks are in`, blocks };
  }
  if (view.stage === "locked") {
    blocks.push(context(`The draft locked with ${missing} ${missing === 1 ? "pick" : "picks"} missing. Missing picks score 0.`));
    return { text: `${title}: locked`, blocks };
  }
  const upNext = view.slots.filter(s => s.pickNo > view.clock.at(-1)!.pickNo && !s.driver).slice(0, 3).map(s => nameOf(view, s.playerId));
  blocks.push(context(`${missing} ${missing === 1 ? "pick" : "picks"} to go${upNext.length ? ` · next up: ${upNext.join(", ")}` : ""}`));
  blocks.push(...notJoined(view, [view.next!.playerId], mentions, "pick"));
  return { text: `${title}: ${view.players.find(p => p.id === view.next!.playerId)?.name} is on the clock`, blocks };
}

function notJoined(view: DraftView, ids: Id[], mentions: Mentions, verb: string): KnownBlock[] {
  const names = ids.filter(id => !mentions.has(id)).map(id => nameOf(view, id));
  return names.length ? [context(`${list(names)} ${names.length === 1 ? "hasn't" : "haven't"} joined in Slack: use \`/draft join\`, or ${verb} on the website.`)] : [];
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export const movedCard = (view: DraftView): Message => simple(`The *${esc(view.race.name)}* draft board has moved to a newer message.`);

// ── Private messages: active constructor ──

export function announcePrompt(view: DraftView, playerId: Id): Message {
  return {
    text: `Announce your active constructor for ${raceTitle(view.race)}`,
    blocks: [
      section(`Announce your active constructor for *${esc(raceTitle(view.race))}*.`),
      context(`Its cars score +${view.boostPct}% if you draft them. The board opens when all three have announced. ${lockLine(view)}`),
      {
        type: "actions", block_id: `announce:${view.race.id}`,
        elements: announceOptions(view, playerId).map(o => ({
          type: "button" as const, action_id: `announce:${o.constructorId}`, value: o.constructorId,
          text: plain(`${o.name} · ${o.allowed ? `${o.left} ${o.left === 1 ? "race" : "races"} left` : "used up"}`),
          // Slack can't grey a button out; a used-up one just explains itself.
          ...(o.allowed && { confirm: {
            title: plain(`Announce ${o.name}?`), text: plain(`${o.name} will be your active constructor for ${view.race.name}. You can't change it afterwards.`),
            confirm: plain("Announce"), deny: plain("Back"),
          } }),
        })),
      },
    ],
  };
}

export function announceDone(view: DraftView, playerId: Id): Message {
  const active = view.players.find(p => p.id === playerId)?.active;
  return simple(`Announced: *${esc(active?.name ?? "?")}* for ${esc(view.race.name)}.`, "I'll message you when it's your turn to pick.");
}

// ── Private messages: picks ──

/** Drivers chosen but not locked in: first pick, then the back-to-back one. */
export type Chosen = (Id | null)[];

/** One driver list, or two when the player has back-to-back picks. */
export function pickPrompt(view: DraftView, chosen: Chosen = []): Message {
  const clock = view.clock;
  const [first, second] = clock;
  const active = view.players.find(p => p.id === first.playerId)?.active;
  const { boosted, others } = pickOptions(view, first.playerId);
  const option = (o: { driver: { id: Id }; label: string }) => ({ text: plain(o.label.slice(0, 75)), value: o.driver.id });
  const groups = [
    { label: plain(`Boosted for you (${active?.name})`), options: boosted.map(option) },
    { label: plain("Everyone else"), options: others.map(option) },
  ].filter(g => g.options.length);
  const initial = clock.map((_, i) => groups.flatMap(g => g.options).find(o => o.value === chosen[i]));
  const name = (i: number) => initial[i] && view.league.drivers.find(d => d.id === initial[i]!.value)?.name;
  const named = clock.map((s, i) => name(i) && `${name(i)} for pick ${s.pickNo}`).filter(Boolean);
  const boostLine = boosted.length
    ? `Your active constructor is ${esc(active?.name ?? "?")}, so ${esc(active?.name ?? "?")} cars score +${view.boostPct}%.`
    : `Your active constructor is ${esc(active?.name ?? "?")}, and it has no boosted cars left to take.`;
  const which = second ? `picks ${first.pickNo} and ${second.pickNo}` : `pick ${first.pickNo}`;
  return {
    text: `You're up: ${which} of ${view.slots.length} for ${view.race.name}`,
    blocks: [
      section(`You're up: ${which} of ${view.slots.length} for *${esc(view.race.name)}*.${second ? " They're back to back, so you can make both now or just the first." : ""}`),
      context(`${boostLine} Drivers already taken aren't listed. ${lockLine(view)}`),
      {
        type: "actions", block_id: pickBlockId(view.race.id, first.pickNo),
        elements: [
          ...clock.map((s, i) => ({
            type: "static_select" as const, action_id: CHOOSE[i],
            placeholder: plain(second ? `Pick ${s.pickNo}: choose a driver…` : "Choose a driver…"),
            option_groups: groups, ...(initial[i] && { initial_option: initial[i] }),
          })),
          {
            type: "button", action_id: "lock_in", style: "primary", text: plain("Lock in"), value: clock.map((_, i) => initial[i]?.value ?? "").join(",") || "none",
            confirm: {
              title: plain(second ? "Lock in?" : "Lock in this pick?"),
              text: plain(named.length ? `Lock in ${named.join(" and ")}?` : second ? "Lock in what you've chosen?" : `Lock in the driver you chose for pick ${first.pickNo}?`),
              confirm: plain("Lock in"), deny: plain("Back"),
            },
          },
          { type: "button", action_id: "view_board", text: plain("View full board"), value: view.race.id },
        ],
      },
    ],
  };
}

/** The driver lists' action IDs, first pick then second. */
export const CHOOSE = ["choose_driver", "choose_driver_2"];
/** The choices carried on the Lock in button. */
export const parseChosen = (value: string | undefined): Chosen => (value && value !== "none" ? value.split(",").map(v => v || null) : []);

export const pickBlockId = (raceId: Id, pickNo: number) => `pick:${raceId}:${pickNo}`;
export function parsePickBlockId(blockId: string): { raceId: Id; pickNo: number } | null {
  const m = blockId.match(/^pick:([^:]+):(\d+)$/);
  return m && { raceId: m[1], pickNo: Number(m[2]) };
}

/** `pair` is the back-to-back pick when both were made from one message. */
export function pickDone(view: DraftView, slot: SlotView, pair: SlotView | null = null): Message {
  const end = pair ?? slot;
  const after = view.slots.find(s => s.pickNo === end.pickNo + 1);
  const mine = view.slots.find(s => s.pickNo > end.pickNo && s.playerId === slot.playerId);
  const follow = !after ? "That was the last pick."
    : after.playerId === slot.playerId ? `You pick again straight away: pick ${after.pickNo}.`
    : `${nameOf(view, after.playerId)} is next. ${mine ? `Your next pick is ${mine.pickNo}, and I'll message you when it's your turn.` : "That was your last pick."}`;
  const taken = (s: SlotView) => `*${esc(s.driver!.name)}*${boostNote(s)}`;
  return simple(pair ? `Locked in for pick ${slot.pickNo}: ${taken(slot)}\nLocked in for pick ${pair.pickNo}: ${taken(pair)}`
    : `Locked in for pick ${slot.pickNo}: ${taken(slot)}`, follow);
}

/** Left on the old message when a pick comes round again after an undo. */
export const pickReopened = (slot: SlotView): Message => simple(`Pick ${slot.pickNo} is open again. Use the newer message below.`);
export const pickOnHold = (slot: SlotView): Message =>
  simple(`Pick ${slot.pickNo} is on hold because an earlier pick was undone.`, "I'll message you again when it's your turn.");

// ── Private messages: closed without an answer ──

export const closedAnnounce = (view: DraftView): Message => simple(view.stage === "cancelled"
  ? `*${esc(view.race.name)}* is cancelled, so there's nothing to announce.`
  : view.stage === "not-started" ? `The *${esc(view.race.name)}* draft hasn't started, so there's nothing to announce yet.`
  : `The *${esc(view.race.name)}* draft locked before you announced.`);

export const closedPick = (view: DraftView, slot: SlotView): Message => simple(view.stage === "cancelled"
  ? `*${esc(view.race.name)}* is cancelled, so pick ${slot.pickNo} isn't needed.`
  : `The *${esc(view.race.name)}* draft locked before pick ${slot.pickNo} went in, so it scores 0.`);

export const leftMessage: Message = simple("You've left the draft in Slack, so this no longer works.", "Use `/draft join` to come back.");

// ── Full board, join, help ──

export function boardModal(view: DraftView): ModalView {
  const lines = view.slots.map(s => pickLine(view, s,
    s.driver ? `${esc(s.driver.name)}${boostNote(s)}` : s.pickNo === view.next?.pickNo ? "_on the clock_" : "—"));
  return {
    type: "modal", title: plain(raceTitle(view.race).slice(0, 24)), close: plain("Close"),
    blocks: [
      context(`Active constructors: ${view.players.map(p => `${esc(p.name)} — ${esc(p.active?.name ?? "not announced")}`).join(" · ")}`),
      section(lines.join("\n") || "The board isn't open yet."),
    ],
  };
}

export function joinPrompt(free: { id: Id; name: string }[]): Message {
  return {
    text: "Which player are you?",
    blocks: [
      section("Which player are you? I'll send your announcements and picks here as private messages."),
      {
        type: "actions", block_id: "join",
        elements: free.map(p => ({
          type: "button" as const, action_id: `join:${p.id}`, value: p.id, text: plain(`I'm ${p.name}`),
          confirm: { title: plain(`Join as ${p.name}?`), text: plain(`You'll make ${p.name}'s picks from this Slack account.`), confirm: plain("Join"), deny: plain("Back") },
        })),
      },
    ],
  };
}

export const HELP = [
  "`/draft start` starts the next race's draft and posts its board here. Commissioner only.",
  "`/draft` moves the board to the bottom of this channel, once the draft has started.",
  "`/draft join` links your Slack account to a player, so you get your turns as private messages.",
  "`/draft leave` removes that link.",
  "Undoing a pick is done on the website.",
].join("\n");
