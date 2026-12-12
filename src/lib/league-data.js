// Database rows → the shapes the rules engine uses, and everything derived
// from them. No React and no client here, so the Slack bot shares it.
import {
  computeLedger, constructorForm, propInputs, scoreSeason, settingsFromRows, settlementSummary,
} from "../rules";

// Supabase returns null instead of [] for empty selects in some paths —
// every list goes through `?? []` (brief §3.9).

export const TABLES = [
  "players", "constructors", "player_constructors", "karting_results", "drivers", "races",
  "race_driver_overrides", "active_constructor_declarations", "draft_orders", "drafts",
  "race_results", "constructor_standings", "settings",
];

const lastName = d => d.name.split(" ").at(-1);
/** Driver pick lists, on the website and in Slack, go by last name. */
const byLastName = (a, b) => lastName(a).localeCompare(lastName(b)) || a.name.localeCompare(b.name);

const num = v => (v == null ? null : Number(v));

export function mapRows(raw) {
  const players = (raw.players ?? []).map(p => ({ id: p.id, name: p.name, seat: p.seat, isCommissioner: !!p.is_commissioner })).sort((a, b) => a.seat - b.seat);
  const constructors = (raw.constructors ?? []).map(c => ({ id: c.id, name: c.name, color: c.color })).sort((a, b) => a.name.localeCompare(b.name));
  const drivers = (raw.drivers ?? []).map(d => ({
    id: d.id, name: d.name, constructorId: d.constructor_id, number: d.number, active: d.active,
    isSubstitute: d.is_substitute, scoringRule: d.scoring_rule,
  })).sort(byLastName);
  const races = (raw.races ?? []).map(r => ({
    id: r.id, round: r.round, name: r.name, countryCode: r.country_code, raceAt: r.race_at, draftLockAt: r.draft_lock_at,
    hasSprint: r.has_sprint, status: r.status, draftUnlocked: r.draft_unlocked, draftStartedAt: r.draft_started_at ?? null, openf1MeetingKey: r.openf1_meeting_key,
    replayMeetingKey: r.replay_meeting_key, resultsSource: r.results_source, resultsUpdatedAt: r.results_updated_at,
  })).sort((a, b) => a.round - b.round);
  const overrides = (raw.race_driver_overrides ?? []).map(o => ({
    id: o.id, raceId: o.race_id, driverId: o.driver_id, constructorId: o.constructor_id, active: o.active, replacesDriverId: o.replaces_driver_id,
  }));
  const declarations = (raw.active_constructor_declarations ?? []).map(d => ({ raceId: d.race_id, playerId: d.player_id, constructorId: d.constructor_id, declaredAt: d.declared_at }));
  const draftOrders = new Map((raw.draft_orders ?? []).map(o => [o.race_id, { raceId: o.race_id, order: [o.first_player_id, o.second_player_id, o.third_player_id], reason: o.reason, setAt: o.set_at }]));
  const picks = (raw.drafts ?? []).map(d => ({ id: d.id, raceId: d.race_id, playerId: d.player_id, driverId: d.driver_id, pickNo: d.pick_no }));
  const results = (raw.race_results ?? []).map(r => ({
    raceId: r.race_id, driverId: r.driver_id, status: r.status, finishPosition: r.finish_position, gridPosition: r.grid_position,
    pitLaneStart: r.pit_lane_start, pole: r.pole, fastestLap: r.fastest_lap, topSpeedKph: num(r.top_speed_kph),
    sprintWin: r.sprint_win, sprintPole: r.sprint_pole,
  }));
  const standings = (raw.constructor_standings ?? []).map(s => ({ constructorId: s.constructor_id, position: s.position, points: Number(s.points), isFinal: s.is_final, updatedAt: s.updated_at }));
  const ownership = (raw.player_constructors ?? []).map(o => ({ playerId: o.player_id, constructorId: o.constructor_id, pickNo: o.pick_no }));
  const karting = (raw.karting_results ?? []).map(k => ({ playerId: k.player_id, rank: k.rank }));
  const settingRows = raw.settings ?? [];
  const kartingChoice = settingRows.find(s => s.key === "karting_choice")?.value ?? null;
  return {
    players, constructors, drivers, races, overrides, declarations, draftOrders, picks, results, standings,
    ownership, karting, kartingChoice, settingRows, settings: settingsFromRows(settingRows),
  };
}

/** Everything the screens need, derived through src/rules. */
export function derive(d) {
  const season = scoreSeason({
    players: d.players, races: d.races, drivers: d.drivers, overrides: d.overrides, results: d.results,
    picks: d.picks, declarations: d.declarations, settings: d.settings,
  });
  const ids = d.players.map(p => p.id);
  const props = propInputs(ids, d.standings, d.ownership);
  const ledger = computeLedger({
    players: ids,
    raceWinners: season.outcomes.map(o => o.winnerId),
    seasonTotals: season.totals,
    prop1Owner: props.prop1Owner,
    prop2Points: props.prop2Points,
    settings: d.settings,
  });
  const forms = new Map(d.constructors.map(c => [c.id, constructorForm(c.id, d.races, d.results, d.drivers, d.overrides)]));
  return { season, ledger, settlement: settlementSummary(ledger), props, forms };
}

/** The next race that hasn't been completed or cancelled. */
export function nextRace(races) {
  return races.find(r => r.status === "scheduled") ?? null;
}

/** "Christine picks first: lowest score at Miami" (the reason is hidden by the spoiler shield). */
export function orderReasonText(reason, firstName, spoiler) {
  if (!reason) return "";
  if (reason.kind === "karting") return `${firstName} picks first: karting qualifier`;
  if (spoiler) return `${firstName} picks first`;
  const at = reason.raceName;
  if (reason.kind === "lowest") return `${firstName} picks first: lowest score at ${at}`;
  if (reason.kind === "lowest-tiebreak-finisher") return `${firstName} picks first: tied lowest at ${at}, drafted the lowest finisher`;
  return `${firstName} picks first: tied lowest at ${at}, slower in karting`;
}
