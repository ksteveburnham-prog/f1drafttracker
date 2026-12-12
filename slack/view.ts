// Where one race's draft stands, worked out through src/rules so Slack and
// the website always agree. Pure: no Slack, no database.
import { derive } from "../src/lib/league-data";
import {
  computeDraftOrder, declarationOptions, draftBoardStatus, draftPool, effectiveConstructor, isDraftLocked, picksOnTheClock, snakeOrder,
  DRIVER_DRAFT_ROUNDS, type Constructor, type Declaration, type DeclarationOption, type DraftOrder, type DraftPick, type Driver,
  type DriverOverride, type Id, type KartingChoice, type KartingResult, type Player, type PlayerConstructor, type Race, type Settings,
  type SnakeSlot,
} from "../src/rules";

/** The parts of mapRows() the bot reads. */
export interface League {
  players: Player[];
  constructors: Constructor[];
  drivers: Driver[];
  races: Race[];
  overrides: DriverOverride[];
  declarations: Declaration[];
  draftOrders: Map<Id, DraftOrder>;
  picks: DraftPick[];
  ownership: PlayerConstructor[];
  karting: KartingResult[];
  kartingChoice: KartingChoice | null;
  settings: Settings;
}

/** not-started → announcing → drafting → complete, or locked / cancelled along the way. */
export type Stage = "not-started" | "announcing" | "drafting" | "complete" | "locked" | "cancelled";

export interface SlotView extends SnakeSlot { driver: Driver | null; boosted: boolean }

export interface DraftView {
  race: Race;
  stage: Stage;
  players: { id: Id; name: string; active: { id: Id; name: string } | null }[];
  order: DraftOrder | null;
  orderFixed: boolean;
  slots: SlotView[];
  next: SlotView | null; // who is on the clock; null unless drafting
  clock: SlotView[]; // next, plus the same player's back-to-back pick if there is one
  boostPct: number;
  league: League;
}

export function draftView(league: League, raceId: Id, now: number): DraftView | null {
  const race = league.races.find(r => r.id === raceId);
  if (!race) return null;
  const teamName = new Map(league.constructors.map(c => [c.id, c.name]));
  const players = league.players.map(p => {
    const id = league.declarations.find(d => d.raceId === raceId && d.playerId === p.id)?.constructorId;
    return { id: p.id, name: p.name, active: id ? { id, name: teamName.get(id) ?? "?" } : null };
  });
  const stored = league.draftOrders.get(raceId);
  const order: DraftOrder | null = stored ?? provisionalOrder(league, race);
  const driverById = new Map<Id, Driver>(league.drivers.map(d => [d.id, d]));
  const picks = league.picks.filter(p => p.raceId === raceId);
  const slots = (order ? snakeOrder(order.order, DRIVER_DRAFT_ROUNDS) : []).map(s => {
    const saved = picks.find(p => p.pickNo === s.pickNo);
    const driver = saved ? driverById.get(saved.driverId) ?? null : null;
    return { ...s, driver, boosted: !!driver && isBoosted(league, raceId, s.playerId, driver) };
  });

  const open = draftBoardStatus(raceId, players.map(p => p.id), league.declarations).open;
  const full = slots.length > 0 && slots.every(s => s.driver);
  const stage: Stage = race.status === "cancelled" ? "cancelled"
    : full ? "complete"
    : race.status === "complete" || isDraftLocked(race, now) ? "locked"
    : !race.draftStartedAt ? "not-started"
    : open ? "drafting" : "announcing";
  const clock = stage === "drafting" ? picksOnTheClock(slots, n => !!slots[n - 1].driver) : [];
  return {
    race, stage, players, order, orderFixed: !!stored, slots, boostPct: league.settings.boostPct, league,
    next: clock[0] ?? null, clock,
  };
}

export function provisionalOrder(league: League, race: Race): DraftOrder | null {
  return computeDraftOrder(race, league.races, derive(league).season.outcomeByRace, league.karting, league.kartingChoice);
}

/** The season setup the weekly draft depends on (same test as the Draft tab). */
export function setupDone(league: League): boolean {
  return league.ownership.length === 6 && league.karting.length === 3 && !!league.kartingChoice;
}

export function teamOf(league: League, raceId: Id, driver: Driver): { id: Id; name: string } | null {
  const id = effectiveConstructor(driver, raceId, league.overrides, new Map(league.drivers.map(d => [d.id, d])));
  return id ? { id, name: league.constructors.find(c => c.id === id)?.name ?? "?" } : null;
}

function isBoosted(league: League, raceId: Id, playerId: Id, driver: Driver): boolean {
  const active = league.declarations.find(d => d.raceId === raceId && d.playerId === playerId)?.constructorId;
  return !!active && driver.scoringRule !== "stroll" && teamOf(league, raceId, driver)?.id === active;
}

export interface PoolOption { driver: Driver; label: string }

/** Drivers this player can take now: boosted cars first, each group by last
 * name (mapRows sorts them). The asterisk marks Stroll, who has his own scoring rule. */
export function pickOptions(view: DraftView, playerId: Id): { boosted: PoolOption[]; others: PoolOption[] } {
  const boosted: PoolOption[] = [], others: PoolOption[] = [];
  for (const driver of draftPool(view.race.id, view.league.drivers, view.league.overrides, view.league.picks)) {
    const team = teamOf(view.league, view.race.id, driver)?.name;
    const star = driver.scoringRule === "stroll" ? "*" : "";
    const note = driver.scoringRule === "double_sub" ? ` (scores x${view.league.settings.doubleSubMultiplier})` : "";
    const option = { driver, label: `${driver.name}${star}${team ? ` — ${team}` : ""}${note}` };
    (isBoosted(view.league, view.race.id, playerId, driver) ? boosted : others).push(option);
  }
  return { boosted, others };
}

export function announceOptions(view: DraftView, playerId: Id): (DeclarationOption & { name: string })[] {
  const owned = view.league.ownership.filter(o => o.playerId === playerId).sort((a, b) => a.pickNo - b.pickNo).map(o => o.constructorId);
  return declarationOptions(playerId, view.race.id, owned, view.league.declarations, view.league.races)
    .map(o => ({ ...o, name: view.league.constructors.find(c => c.id === o.constructorId)?.name ?? "?" }));
}
