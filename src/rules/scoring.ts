// 2027 scoring rules — the single source of truth (brief §3 "Scoring in one
// place", §4.6). Everything here is integer arithmetic: no float multiplies.

import type { Settings } from "./settings";
import type {
  Declaration, Driver, DriverOverride, DraftPick, Id, Player, Race, RaceResult, ResultStatus, ScoringRule,
} from "./types";

export const GRID_SIZE = 22;

/** Grand Prix finishing points by position (index = position). */
export const FINISH_POINTS: readonly number[] = Object.freeze([
  0, // unused
  30, 23, 19, 17, 16, 15, 15, 14, 13, 12, // P1–P10
  10, 9, 8, 7, 6, 3, 2, // P11–P17
  1, 1, 1, 1, 1, // P18–P22
]);

/** Points for a finisher in a given position. Non-finishers score 0. */
export function finishPoints(position: number | null | undefined, status: ResultStatus = "finished"): number {
  if (status !== "finished" || position == null) return 0;
  if (!Number.isInteger(position) || position < 1 || position > GRID_SIZE) return 0;
  return FINISH_POINTS[position];
}

/** round_half_up(points × (100 + pct) / 100) in integer arithmetic.
 * With the default 15 this is Math.floor((points * 115 + 50) / 100). */
export function applyBoost(points: number, pct: number): number {
  if (!Number.isInteger(points) || points < 0) throw new RangeError(`boost needs a non-negative integer, got ${points}`);
  if (!Number.isInteger(pct) || pct < 0) throw new RangeError(`boost percent must be a non-negative integer, got ${pct}`);
  return Math.floor((points * (100 + pct) + 50) / 100);
}

// ── Per-race driver lookups (substitutes and constructor overrides) ──

export function findOverride(overrides: readonly DriverOverride[], raceId: Id, driverId: Id): DriverOverride | null {
  return overrides.find(o => o.raceId === raceId && o.driverId === driverId) ?? null;
}

/** The substitute racing in this driver's seat this weekend, if any. */
export function substituteFor(overrides: readonly DriverOverride[], raceId: Id, driverId: Id): Id | null {
  return overrides.find(o => o.raceId === raceId && o.replacesDriverId === driverId)?.driverId ?? null;
}

/** True when this driver is racing this weekend as a substitute. */
export function isSubstituteAppearance(overrides: readonly DriverOverride[], raceId: Id, driverId: Id): boolean {
  return overrides.some(o => o.raceId === raceId && o.driverId === driverId && o.replacesDriverId != null);
}

/** Which constructor's car the driver is in this weekend: the override if one
 * exists, otherwise the driver's own constructor. A substitute takes the
 * replaced driver's constructor unless the override names one. */
export function effectiveConstructor(
  driver: Driver | undefined, raceId: Id, overrides: readonly DriverOverride[], drivers?: ReadonlyMap<Id, Driver>,
): Id | null {
  if (!driver) return null;
  const ov = findOverride(overrides, raceId, driver.id);
  if (ov?.constructorId) return ov.constructorId;
  if (ov?.replacesDriverId && drivers) return drivers.get(ov.replacesDriverId)?.constructorId ?? driver.constructorId;
  return driver.constructorId;
}

/** Is the driver in a race seat this weekend? */
export function isRaceActive(driver: Driver, raceId: Id, overrides: readonly DriverOverride[]): boolean {
  if (substituteFor(overrides, raceId, driver.id)) return false; // replaced this weekend
  const ov = findOverride(overrides, raceId, driver.id);
  if (ov?.replacesDriverId) return true;
  if (ov && ov.active != null) return ov.active;
  return driver.active;
}

// ── Race-level bonus winners ──

/** Most places gained, Grand Prix only: official grid (pit lane = 22nd) to
 * finish. Only finishers can win, the gain must be at least one place, and a
 * tie goes to the driver who started lower. */
export function mostPlacesGainedWinner(results: readonly RaceResult[]): Id | null {
  let best: { id: Id; gain: number; start: number } | null = null;
  for (const r of results) {
    if (r.status !== "finished" || r.finishPosition == null) continue;
    const start = r.pitLaneStart ? GRID_SIZE : r.gridPosition;
    if (start == null) continue;
    const gain = start - r.finishPosition;
    if (gain < 1) continue;
    if (!best || gain > best.gain || (gain === best.gain && start > best.start)) best = { id: r.driverId, gain, start };
  }
  return best?.id ?? null;
}

/** Highest speed-trap reading in the Grand Prix; every driver on that speed
 * gets the bonus. Non-finishers are eligible. */
export function topSpeedWinners(results: readonly RaceResult[]): Set<Id> {
  let max = -Infinity;
  for (const r of results) if (r.topSpeedKph != null && r.topSpeedKph > max) max = r.topSpeedKph;
  const out = new Set<Id>();
  if (max === -Infinity) return out;
  for (const r of results) if (r.topSpeedKph === max) out.add(r.driverId);
  return out;
}

// ── Driver and player scoring ──

export type BonusKind = "pole" | "fastestLap" | "topSpeed" | "mostPlacesGained" | "sprintWin" | "sprintPole";

export interface BonusLine { kind: BonusKind; points: number }

export interface DriverScore {
  draftedDriverId: Id;
  scoringDriverId: Id; // the substitute when one raced in the drafted driver's seat
  substituted: boolean;
  hasResult: boolean;
  status: ResultStatus | null;
  finishPosition: number | null;
  rule: ScoringRule | null; // rule actually applied
  basePoints: number; // finishing points before the boost (or the Stroll value)
  boosted: boolean;
  finishScore: number; // after the boost / Stroll rule
  bonuses: BonusLine[];
  subtotal: number;
  multiplier: number;
  total: number;
  constructorId: Id | null; // the car he raced
}

export interface RaceContext {
  race: Race;
  drivers: ReadonlyMap<Id, Driver>;
  overrides: readonly DriverOverride[];
  results: ReadonlyMap<Id, RaceResult>; // by driverId, this race only
  settings: Settings;
  mostPlacesGained: Id | null;
  topSpeed: ReadonlySet<Id>;
}

export function buildRaceContext(
  race: Race, drivers: ReadonlyMap<Id, Driver>, overrides: readonly DriverOverride[],
  allResults: readonly RaceResult[], settings: Settings,
): RaceContext {
  const raceResults = allResults.filter(r => r.raceId === race.id);
  const raceOverrides = overrides.filter(o => o.raceId === race.id);
  return {
    race,
    drivers,
    overrides: raceOverrides,
    results: new Map(raceResults.map(r => [r.driverId, r])),
    settings,
    mostPlacesGained: mostPlacesGainedWinner(raceResults),
    topSpeed: topSpeedWinners(raceResults),
  };
}

export function scoreDriver(draftedDriverId: Id, activeConstructorId: Id | null, ctx: RaceContext): DriverScore {
  const { race, drivers, overrides, settings: s } = ctx;
  const sub = substituteFor(overrides, race.id, draftedDriverId);
  const scoringDriverId = sub ?? draftedDriverId;
  const driver = drivers.get(scoringDriverId);
  const result = ctx.results.get(scoringDriverId);
  const constructorId = effectiveConstructor(driver, race.id, overrides, drivers);
  const base: DriverScore = {
    draftedDriverId, scoringDriverId, substituted: sub != null, hasResult: !!result,
    status: result?.status ?? null, finishPosition: result?.finishPosition ?? null,
    rule: null, basePoints: 0, boosted: false, finishScore: 0, bonuses: [], subtotal: 0, multiplier: 1, total: 0,
    constructorId,
  };
  if (!result) return base;

  const rule = driver?.scoringRule ?? null;
  let basePoints: number;
  let boosted = false;
  let finishScore: number;
  if (rule === "stroll") {
    // The Stroll rule follows Stroll, not the car: a substitute in his seat
    // scores normally because the scoring driver is then the substitute.
    basePoints = result.status === "finished" ? s.strollFinishedPoints : s.strollDnfPoints;
    finishScore = basePoints; // never boosted
  } else {
    basePoints = finishPoints(result.finishPosition, result.status);
    boosted = activeConstructorId != null && constructorId === activeConstructorId;
    finishScore = boosted ? applyBoost(basePoints, s.boostPct) : basePoints;
  }

  const bonuses: BonusLine[] = [];
  if (result.pole) bonuses.push({ kind: "pole", points: s.poleBonus });
  if (result.fastestLap) bonuses.push({ kind: "fastestLap", points: s.fastestLapBonus });
  if (ctx.topSpeed.has(scoringDriverId)) bonuses.push({ kind: "topSpeed", points: s.topSpeedBonus });
  if (ctx.mostPlacesGained === scoringDriverId) bonuses.push({ kind: "mostPlacesGained", points: s.mostPlacesGainedBonus });
  if (race.hasSprint && result.sprintWin) bonuses.push({ kind: "sprintWin", points: s.sprintWinBonus });
  if (race.hasSprint && result.sprintPole) bonuses.push({ kind: "sprintPole", points: s.sprintPoleBonus });

  const subtotal = finishScore + bonuses.reduce((a, b) => a + b.points, 0);
  const doubled = rule === "double_sub" && isSubstituteAppearance(overrides, race.id, scoringDriverId);
  const multiplier = doubled ? s.doubleSubMultiplier : 1;
  return {
    ...base,
    rule: rule === "stroll" || doubled ? rule : null,
    basePoints, boosted, finishScore, bonuses, subtotal, multiplier, total: subtotal * multiplier,
  };
}

export interface PlayerRaceScore {
  playerId: Id;
  activeConstructorId: Id | null;
  drivers: DriverScore[]; // in pick order
  total: number;
  /** Best Sunday finishing position among this player's finishers (race-winner tiebreak). */
  bestFinish: number | null;
  /** Worst finishing position among this player's finishers (draft-order tiebreak). */
  worstFinish: number | null;
}

export function scorePlayerRace(
  playerId: Id, ctx: RaceContext, picks: readonly DraftPick[], declarations: readonly Declaration[],
): PlayerRaceScore {
  const active = declarations.find(d => d.raceId === ctx.race.id && d.playerId === playerId)?.constructorId ?? null;
  const mine = picks.filter(p => p.raceId === ctx.race.id && p.playerId === playerId).sort((a, b) => a.pickNo - b.pickNo);
  const drivers = mine.map(p => scoreDriver(p.driverId, active, ctx));
  const finishes = drivers.filter(d => d.status === "finished" && d.finishPosition != null).map(d => d.finishPosition as number);
  return {
    playerId,
    activeConstructorId: active,
    drivers,
    total: drivers.reduce((a, d) => a + d.total, 0),
    bestFinish: finishes.length ? Math.min(...finishes) : null,
    worstFinish: finishes.length ? Math.max(...finishes) : null,
  };
}

export interface RaceOutcome {
  raceId: Id;
  round: number;
  raceName: string;
  scores: PlayerRaceScore[];
  winnerId: Id | null; // null only if totals and the tiebreak are both level
  /** Totals were level and the best-Sunday-finisher tiebreak decided it. */
  decidedByTiebreak: boolean;
}

/** Race winner: highest total; if totals tie, the tied player whose best
 * driver finished highest on Sunday (finishing position only). */
export function pickWinner(scores: readonly PlayerRaceScore[]): { winnerId: Id | null; decidedByTiebreak: boolean } {
  if (!scores.length) return { winnerId: null, decidedByTiebreak: false };
  const top = Math.max(...scores.map(s => s.total));
  const tied = scores.filter(s => s.total === top);
  if (tied.length === 1) return { winnerId: tied[0].playerId, decidedByTiebreak: false };
  const best = Math.min(...tied.map(s => s.bestFinish ?? Infinity));
  const byFinish = tied.filter(s => (s.bestFinish ?? Infinity) === best);
  if (best === Infinity || byFinish.length !== 1) return { winnerId: null, decidedByTiebreak: false };
  return { winnerId: byFinish[0].playerId, decidedByTiebreak: true };
}

export function scoreRace(
  ctx: RaceContext, players: readonly Player[], picks: readonly DraftPick[], declarations: readonly Declaration[],
): RaceOutcome {
  const scores = players.map(p => scorePlayerRace(p.id, ctx, picks, declarations));
  const { winnerId, decidedByTiebreak } = pickWinner(scores);
  return { raceId: ctx.race.id, round: ctx.race.round, raceName: ctx.race.name, scores, winnerId, decidedByTiebreak };
}

export interface SeasonInput {
  players: readonly Player[];
  races: readonly Race[];
  drivers: readonly Driver[];
  overrides: readonly DriverOverride[];
  results: readonly RaceResult[];
  picks: readonly DraftPick[];
  declarations: readonly Declaration[];
  settings: Settings;
}

export interface Standing { playerId: Id; points: number; wins: number; racesScored: number }

export interface Season {
  outcomes: RaceOutcome[]; // completed races only, by round
  outcomeByRace: Map<Id, RaceOutcome>;
  standings: Standing[]; // highest points first
  totals: Map<Id, number>;
}

/** Score every completed race. Cancelled and scheduled races score nothing. */
export function scoreSeason(input: SeasonInput): Season {
  const drivers = new Map(input.drivers.map(d => [d.id, d]));
  const outcomes = [...input.races]
    .filter(r => r.status === "complete")
    .sort((a, b) => a.round - b.round)
    .map(race => scoreRace(buildRaceContext(race, drivers, input.overrides, input.results, input.settings),
      input.players, input.picks, input.declarations));
  const totals = new Map<Id, number>(input.players.map(p => [p.id, 0]));
  const wins = new Map<Id, number>(input.players.map(p => [p.id, 0]));
  for (const o of outcomes) {
    for (const s of o.scores) totals.set(s.playerId, (totals.get(s.playerId) ?? 0) + s.total);
    if (o.winnerId) wins.set(o.winnerId, (wins.get(o.winnerId) ?? 0) + 1);
  }
  const standings = input.players
    .map(p => ({ playerId: p.id, points: totals.get(p.id) ?? 0, wins: wins.get(p.id) ?? 0, racesScored: outcomes.length }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins);
  return { outcomes, outcomeByRace: new Map(outcomes.map(o => [o.raceId, o])), standings, totals };
}

/** 2026's "Best Value Pick": the drafted driver whose scoring rank beat his
 * pick slot by the most places. Null if nobody out-performed their slot. */
export function bestValuePick(outcome: RaceOutcome, picks: readonly DraftPick[]): { playerId: Id; driverId: Id; pickNo: number; scoreRank: number } | null {
  const rows = outcome.scores.flatMap(s => s.drivers.map(d => {
    const pick = picks.find(p => p.raceId === outcome.raceId && p.playerId === s.playerId && p.driverId === d.draftedDriverId);
    return pick ? { playerId: s.playerId, driverId: d.draftedDriverId, pickNo: pick.pickNo, total: d.total } : null;
  })).filter((r): r is NonNullable<typeof r> => r != null);
  if (rows.length < 2) return null;
  const ranked = [...rows].sort((a, b) => b.total - a.total || a.pickNo - b.pickNo);
  let bestIdx = -1;
  let bestValue = 0;
  for (let i = 0; i < ranked.length; i++) {
    const value = ranked[i].pickNo - (i + 1);
    if (value > bestValue) { bestValue = value; bestIdx = i; }
  }
  if (bestIdx < 0) return null;
  const r = ranked[bestIdx];
  return { playerId: r.playerId, driverId: r.driverId, pickNo: r.pickNo, scoreRank: bestIdx + 1 };
}
