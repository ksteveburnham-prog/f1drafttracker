// Draft rules: karting setup, snake order, weekly pick order, active
// constructor announcements, the draft pool and the lock (brief §4.3–4.5).

import { isRaceActive, type RaceOutcome } from "./scoring";
import type {
  Declaration, Driver, DriverOverride, DraftPick, Id, KartingChoice, KartingResult, Race,
} from "./types";

export const DRIVER_DRAFT_ROUNDS = 7;
export const CONSTRUCTOR_DRAFT_ROUNDS = 2;

/** 0-based seat for a 1-based pick number in a snake draft.
 * Three seats: picks 1,6,7,12,13,18,19 → seat 0. */
export function snakeSeat(pickNo: number, seats = 3): number {
  const round = Math.ceil(pickNo / seats);
  const i = (pickNo - 1) % seats;
  return round % 2 === 1 ? i : seats - 1 - i;
}

export interface SnakeSlot { pickNo: number; round: number; playerId: Id }

export function snakeOrder(order: readonly Id[], rounds: number): SnakeSlot[] {
  const out: SnakeSlot[] = [];
  for (let pickNo = 1; pickNo <= order.length * rounds; pickNo++) {
    out.push({ pickNo, round: Math.ceil(pickNo / order.length), playerId: order[snakeSeat(pickNo, order.length)] });
  }
  return out;
}

/** The open pick, plus the one after it when the snake gives the same player
 * both (3-4, 6-7, 9-10…). That player may make the two together. */
export function picksOnTheClock<T extends SnakeSlot>(slots: readonly T[], taken: (pickNo: number) => boolean): T[] {
  const i = slots.findIndex(s => !taken(s.pickNo));
  if (i < 0) return [];
  const after = slots[i + 1];
  return after && after.playerId === slots[i].playerId && !taken(after.pickNo) ? [slots[i], after] : [slots[i]];
}

/** Karting qualifier (brief §4.3). The fastest chooses the first constructor
 * pick or the Race 1 first pick and goes last in the other; the second
 * fastest takes the first pick the fastest didn't choose; the third fastest
 * picks second in both. */
export function kartingOrders(karting: readonly KartingResult[], choice: KartingChoice): { constructorOrder: Id[]; race1Order: Id[] } | null {
  const ranked = [...karting].sort((a, b) => a.rank - b.rank).map(k => k.playerId);
  if (ranked.length !== 3) return null;
  const [fastest, second, third] = ranked;
  const chosen = [fastest, third, second];
  const other = [second, third, fastest];
  return choice === "constructor"
    ? { constructorOrder: chosen, race1Order: other }
    : { constructorOrder: other, race1Order: chosen };
}

export type DraftOrderReason =
  | { kind: "karting" }
  | { kind: "lowest"; raceId: Id; raceName: string }
  | { kind: "lowest-tiebreak-finisher"; raceId: Id; raceName: string }
  | { kind: "lowest-tiebreak-karting"; raceId: Id; raceName: string };

export interface DraftOrder { order: Id[]; reason: DraftOrderReason }

/** The previous scored race before this one (cancelled races are skipped). */
export function previousScoredRace(race: Race, races: readonly Race[]): Race | null {
  return [...races]
    .filter(r => r.round < race.round && r.status === "complete")
    .sort((a, b) => b.round - a.round)[0] ?? null;
}

/** Weekly pick order (brief §4.4.2): lowest score in the previous scored race
 * picks first and the winner picks last. A tie for lowest goes to whoever
 * drafted the lowest-finishing finisher; failing that, the slower karter. */
export function computeDraftOrder(
  race: Race, races: readonly Race[], outcomes: ReadonlyMap<Id, RaceOutcome>,
  karting: readonly KartingResult[], choice: KartingChoice | null,
): DraftOrder | null {
  const prev = previousScoredRace(race, races);
  const outcome = prev ? outcomes.get(prev.id) : undefined;
  if (!prev || !outcome) {
    const k = choice ? kartingOrders(karting, choice) : null;
    return k ? { order: k.race1Order, reason: { kind: "karting" } } : null;
  }
  const kartRank = new Map(karting.map(k => [k.playerId, k.rank]));
  const rest = outcome.scores.filter(s => s.playerId !== outcome.winnerId);
  // Lowest total first; tie → higher worstFinish (a lower-finishing driver)
  // first, no finisher ranks after any finisher; then slower karter first.
  const sorted = [...rest].sort((a, b) =>
    a.total - b.total
    || (b.worstFinish ?? -1) - (a.worstFinish ?? -1)
    || (kartRank.get(b.playerId) ?? 0) - (kartRank.get(a.playerId) ?? 0));
  const order = sorted.map(s => s.playerId);
  if (outcome.winnerId) order.push(outcome.winnerId);

  const [first, second] = sorted;
  let kind: DraftOrderReason["kind"] = "lowest";
  if (second && first.total === second.total) {
    kind = (first.worstFinish ?? -1) !== (second.worstFinish ?? -1) ? "lowest-tiebreak-finisher" : "lowest-tiebreak-karting";
  }
  return { order, reason: { kind, raceId: prev.id, raceName: prev.name } };
}

// ── Active constructor (brief §4.5) ──

/** Each constructor's cap: ceil(non-cancelled races ÷ 2) — 12 in a 24-race season. */
export function activeConstructorCap(races: readonly Race[]): number {
  return Math.ceil(races.filter(r => r.status !== "cancelled").length / 2);
}

/** Uses per constructor for one player, ignoring cancelled races and,
 * optionally, one race (the one being announced). */
export function constructorUses(
  playerId: Id, declarations: readonly Declaration[], races: readonly Race[], excludeRaceId?: Id,
): Map<Id, number> {
  const cancelled = new Set(races.filter(r => r.status === "cancelled").map(r => r.id));
  const uses = new Map<Id, number>();
  for (const d of declarations) {
    if (d.playerId !== playerId || cancelled.has(d.raceId) || d.raceId === excludeRaceId) continue;
    uses.set(d.constructorId, (uses.get(d.constructorId) ?? 0) + 1);
  }
  return uses;
}

export interface DeclarationOption { constructorId: Id; used: number; left: number; allowed: boolean }

export function declarationOptions(
  playerId: Id, raceId: Id, owned: readonly Id[], declarations: readonly Declaration[], races: readonly Race[],
): DeclarationOption[] {
  const cap = activeConstructorCap(races);
  const uses = constructorUses(playerId, declarations, races, raceId);
  return owned.map(constructorId => {
    const used = uses.get(constructorId) ?? 0;
    return { constructorId, used, left: Math.max(0, cap - used), allowed: used < cap };
  });
}

/** Remaining uses including the current race's announcement (for display). */
export function usesLeft(playerId: Id, owned: readonly Id[], declarations: readonly Declaration[], races: readonly Race[]): { constructorId: Id; left: number; used: number }[] {
  const cap = activeConstructorCap(races);
  const uses = constructorUses(playerId, declarations, races);
  return owned.map(constructorId => ({ constructorId, used: uses.get(constructorId) ?? 0, left: Math.max(0, cap - (uses.get(constructorId) ?? 0)) }));
}

/** The board stays closed until all three players have announced. */
export function draftBoardStatus(raceId: Id, playerIds: readonly Id[], declarations: readonly Declaration[]): { open: boolean; waitingFor: Id[] } {
  const declared = new Set(declarations.filter(d => d.raceId === raceId).map(d => d.playerId));
  const waitingFor = playerIds.filter(id => !declared.has(id));
  return { open: waitingFor.length === 0, waitingFor };
}

// ── Pool and lock ──

/** Drivers still available to pick for this race: those in a race seat this
 * weekend, minus anyone drafted, minus a substitute whose replaced driver was
 * already drafted (he scores for that player instead — decision 3). */
export function draftPool(raceId: Id, drivers: readonly Driver[], overrides: readonly DriverOverride[], picks: readonly DraftPick[]): Driver[] {
  const raceOverrides = overrides.filter(o => o.raceId === raceId);
  const drafted = new Set(picks.filter(p => p.raceId === raceId).map(p => p.driverId));
  return drivers.filter(d => {
    if (drafted.has(d.id)) return false;
    if (!isRaceActive(d, raceId, raceOverrides)) return false;
    const replaces = raceOverrides.find(o => o.driverId === d.id)?.replacesDriverId;
    if (replaces && drafted.has(replaces)) return false;
    return true;
  });
}

export function isDraftLocked(race: Race, now: number = Date.now()): boolean {
  return !race.draftUnlocked && now >= Date.parse(race.draftLockAt);
}

/** Why the commissioner can't start this race's draft, or null if they can.
 * Only the next race can start: its pick order comes from the last result. */
export function startBlockedReason(race: Race, races: readonly Race[], now: number = Date.now()): string | null {
  if (race.draftStartedAt) return `The ${race.name} draft has already started.`;
  if (race.status !== "scheduled") return `${race.name} is ${race.status}.`;
  if (isDraftLocked(race, now)) return `The ${race.name} draft is locked.`;
  const earlier = [...races].filter(r => r.status === "scheduled" && r.round < race.round).sort((a, b) => a.round - b.round)[0];
  return earlier ? `${race.name} can start once ${earlier.name} is finished, because its pick order comes from the last result.` : null;
}
