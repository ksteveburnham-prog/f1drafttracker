// Demo state for Steve's review (brief §7): a finished karting result and
// constructor draft, five rounds replayed from 2026 OpenF1 data onto the
// 2027 grid, Yuki subbing for a drafted Stroll, running constructor standings, and
// Round 6 (Miami) waiting on Christine's announcement.
//
//   npm run seed:demo     (wipes any previous demo state first)
//   npm run seed:clean    (removes it again)
//
// Every draft order, pool and score comes from src/rules, the same code the
// app runs.
import {
  computeDraftOrder, draftPool, effectiveConstructor, kartingOrders, scoreSeason, snakeOrder, settingsFromRows,
  type Declaration, type Driver, type DriverOverride, type DraftPick, type Race, type RaceResult,
} from "../src/rules";
import { loadReplayBundle, parseBundle, REPLAY_ALIASES, type OpenF1Bundle } from "../src/lib/openf1";
import { must, serviceClient } from "./local-db";
import { cleanDemo } from "./clean-demo";

const db = serviceClient();
await cleanDemo(db);

// ── Load the base seed ──
const players = must(await db.from("players").select("*").order("seat"), "players") as { id: string; name: string; seat: number }[];
if (players.length !== 3) throw new Error("Base seed missing: run `npm run db:reset` first.");
const constructors = must(await db.from("constructors").select("*"), "constructors") as { id: string; name: string }[];
const driverRows = must(await db.from("drivers").select("*"), "drivers") as Record<string, unknown>[];
const raceRows = must(await db.from("races").select("*").order("round"), "races") as Record<string, unknown>[];
const settings = settingsFromRows(must(await db.from("settings").select("*"), "settings") as { key: string; value: unknown }[]);

const P = Object.fromEntries(players.map(p => [p.name, p.id]));
const T = Object.fromEntries(constructors.map(c => [c.name, c.id]));
const drivers: Driver[] = driverRows.map(d => ({
  id: d.id as string, name: d.name as string, constructorId: d.constructor_id as string | null, number: d.number as number | null,
  active: d.active as boolean, isSubstitute: d.is_substitute as boolean, scoringRule: d.scoring_rule as Driver["scoringRule"],
}));
const D = Object.fromEntries(drivers.map(d => [d.name, d.id]));
const races: Race[] = raceRows.map(r => ({
  id: r.id as string, round: r.round as number, name: r.name as string, countryCode: r.country_code as string,
  raceAt: r.race_at as string, draftLockAt: r.draft_lock_at as string, hasSprint: r.has_sprint as boolean,
  status: "scheduled", draftUnlocked: false, draftStartedAt: null,
}));
const byRound = (n: number) => races.find(r => r.round === n)!;

// Let the guards accept seeded history whatever today's date is.
must(await db.from("races").update({ draft_unlocked: true }).lte("round", 6), "unlock demo races");
must(await db.from("races").update({ draft_started_at: new Date().toISOString() }).lte("round", 6), "start demo drafts");

// ── Season setup ──
const karting = [{ playerId: P.Trevor, rank: 1 }, { playerId: P.Christine, rank: 2 }, { playerId: P.Steve, rank: 3 }];
must(await db.from("karting_results").insert(karting.map(k => ({ player_id: k.playerId, rank: k.rank }))), "karting");
must(await db.from("settings").upsert({ key: "karting_choice", value: "constructor" }), "karting choice");
const orders = kartingOrders(karting, "constructor")!; // Trevor took the first constructor pick
const constructorPicks = ["McLaren", "Mercedes", "Ferrari", "Red Bull", "Haas", "Williams"];
const ownership = snakeOrder(orders.constructorOrder, 2).map((s, i) => ({ playerId: s.playerId, constructorId: T[constructorPicks[i]], pickNo: s.pickNo }));
must(await db.from("player_constructors").insert(ownership.map(o => ({ player_id: o.playerId, constructor_id: o.constructorId, pick_no: o.pickNo }))), "constructor draft");

// ── Replay plan: 2026 meeting → 2027 round, and who each player runs ──
const PLAN = [
  { round: 1, meeting: 1280, active: { Steve: "Mercedes", Trevor: "McLaren", Christine: "Ferrari" } },
  { round: 2, meeting: 1279, active: { Steve: "Mercedes", Trevor: "Williams", Christine: "Red Bull" }, sub: { driver: "Yuki Tsunoda", replaces: "Lance Stroll" } },
  { round: 3, meeting: 1284, active: { Steve: "Haas", Trevor: "McLaren", Christine: "Red Bull" } },
  { round: 4, meeting: 1285, active: { Steve: "Mercedes", Trevor: "McLaren", Christine: "Ferrari" } },
  { round: 5, meeting: 1281, active: { Steve: "Haas", Trevor: "Williams", Christine: "Ferrari" } },
] as const;

// Pre-season pecking order the players draft from, nudged per player.
const STRENGTH = [
  "George Russell", "Kimi Antonelli", "Lando Norris", "Oscar Piastri", "Charles Leclerc", "Lewis Hamilton", "Max Verstappen",
  "Isack Hadjar", "Ollie Bearman", "Pierre Gasly", "Arvid Lindblad", "Liam Lawson", "Nico Hulkenberg", "Gabriel Bortoleto",
  "Carlos Sainz", "Alex Albon", "Lance Stroll", "Fernando Alonso", "Franco Colapinto", "Rafael Camara", "Sergio Perez",
  "Valtteri Bottas", "Yuki Tsunoda",
];
let seed = 2027;
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

const overrides: DriverOverride[] = [];
const declarations: Declaration[] = [];
const picks: DraftPick[] = [];
const results: RaceResult[] = [];
const bundles = new Map<number, OpenF1Bundle>();
const driverMap = new Map(drivers.map(d => [d.id, d]));

for (const step of PLAN) {
  const race = byRound(step.round);
  must(await db.from("races").update({ replay_meeting_key: step.meeting }).eq("id", race.id), "replay key");

  for (const [name, team] of Object.entries(step.active)) {
    declarations.push({ raceId: race.id, playerId: P[name], constructorId: T[team] });
    must(await db.from("active_constructor_declarations").insert({ race_id: race.id, player_id: P[name], constructor_id: T[team] }), "announce");
  }

  // Order from everything scored so far, exactly as the app would.
  const season = scoreSeason({ players, races, drivers, overrides, results, picks, declarations, settings });
  const order = computeDraftOrder(race, races, season.outcomeByRace, karting, "constructor")!;
  must(await db.from("draft_orders").insert({
    race_id: race.id, first_player_id: order.order[0], second_player_id: order.order[1], third_player_id: order.order[2], reason: order.reason,
  }), "draft order");

  for (const slot of snakeOrder(order.order, 7)) {
    const pool = draftPool(race.id, drivers, overrides, picks);
    const active = step.active[players.find(p => p.id === slot.playerId)!.name as keyof typeof step.active];
    const rank = (d: Driver) => {
      const base = STRENGTH.indexOf(d.name);
      const team = effectiveConstructor(d, race.id, overrides, driverMap);
      const boost = team === T[active] && d.scoringRule !== "stroll" ? -2.5 : 0;
      return base + boost + rand() * 3.5;
    };
    const choice = [...pool].sort((a, b) => rank(a) - rank(b))[0];
    const pick = { raceId: race.id, playerId: slot.playerId, driverId: choice.id, pickNo: slot.pickNo };
    picks.push(pick);
    must(await db.from("drafts").insert({ race_id: pick.raceId, player_id: pick.playerId, driver_id: pick.driverId, pick_no: pick.pickNo }), `pick ${slot.pickNo}`);
  }

  // A substitute announced after the draft: he scores for whoever drafted
  // the driver he replaces (decision 3).
  if ("sub" in step && step.sub) {
    const o = { raceId: race.id, driverId: D[step.sub.driver], constructorId: null, active: true, replacesDriverId: D[step.sub.replaces] };
    must(await db.from("race_driver_overrides").insert({ race_id: o.raceId, driver_id: o.driverId, replaces_driver_id: o.replacesDriverId, active: true }), "substitute");
    overrides.push(o);
  }

  // Results: the 2026 meeting replayed onto the 2027 grid.
  const bundle = await loadReplayBundle(step.meeting);
  bundles.set(step.round, bundle);
  const aliases: Record<string, string> = { ...REPLAY_ALIASES };
  if ("sub" in step && step.sub) aliases[step.sub.replaces.split(" ").slice(-1)[0]] = step.sub.driver;
  const { rows, unmatched } = parseBundle(bundle, drivers, { hasSprint: race.hasSprint, aliases });
  if (unmatched.length) console.warn(`R${step.round}: skipped ${unmatched.join(", ")}`);
  for (const r of rows) results.push({ raceId: race.id, ...r });
  must(await db.from("race_results").insert(rows.map(r => ({
    race_id: race.id, driver_id: r.driverId, status: r.status, finish_position: r.finishPosition, grid_position: r.gridPosition,
    pit_lane_start: r.pitLaneStart, pole: r.pole, fastest_lap: r.fastestLap, top_speed: r.topSpeed, most_places_gained: r.mostPlacesGained,
    sprint_win: r.sprintWin, sprint_pole: r.sprintPole,
  }))), "results");
  must(await db.from("races").update({ status: "complete", results_source: "replay", results_updated_at: new Date().toISOString() }).eq("id", race.id), "complete race");
  race.status = "complete";
  console.log(`R${step.round} ${race.name}: replayed ${bundle.meetingName}; ${players.find(p => p.id === order.order[0])!.name} picked first (${order.reason.kind}).`);
}

// ── Round 6: Steve and Trevor have announced, Christine hasn't ──
const miami = byRound(6);
must(await db.from("races").update({ replay_meeting_key: 1286 }).eq("id", miami.id), "replay key R6");
must(await db.from("active_constructor_declarations").insert([
  { race_id: miami.id, player_id: P.Steve, constructor_id: T.Haas },
  { race_id: miami.id, player_id: P.Trevor, constructor_id: T.McLaren },
]), "R6 announcements");

// ── Running constructor standings (official F1 points, GP + sprint) ──
const GP = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const SPRINT = [8, 7, 6, 5, 4, 3, 2, 1];
const points = new Map<string, number>(constructors.map(c => [c.id, 0]));
for (const step of PLAN) {
  const race = byRound(step.round);
  const bundle = bundles.get(step.round)!;
  const aliases: Record<string, string> = { ...REPLAY_ALIASES };
  if ("sub" in step && step.sub) aliases[step.sub.replaces.split(" ").slice(-1)[0]] = step.sub.driver;
  const { rows } = parseBundle(bundle, drivers, { hasSprint: race.hasSprint, aliases });
  const carOf = (driverId: string) => effectiveConstructor(driverMap.get(driverId), race.id, overrides, driverMap);
  for (const r of rows) {
    if (r.finishPosition && r.status !== "dsq" && r.status !== "dns" && r.finishPosition <= 10) {
      const c = carOf(r.driverId); if (c) points.set(c, points.get(c)! + GP[r.finishPosition - 1]);
    }
  }
  if (race.hasSprint) {
    const parsed = new Map(rows.map(r => [r.driverId, r]));
    const numToDriver = new Map<number, string>();
    for (const d of bundle.drivers) {
      const name = d.lastName === "Ocon" ? "Rafael Camara" : drivers.find(x => x.name.split(" ").slice(-1)[0].toLowerCase() === d.lastName.toLowerCase())?.name;
      if (name && D[name] && parsed.has(D[name])) numToDriver.set(d.number, D[name]);
    }
    for (const s of bundle.sprint) {
      if (s.position && s.position <= 8) {
        const id = numToDriver.get(s.number); const c = id ? carOf(id) : null;
        if (c) points.set(c, points.get(c)! + SPRINT[s.position - 1]);
      }
    }
  }
}
const ranked = [...points.entries()].sort((a, b) => b[1] - a[1]);
must(await db.from("constructor_standings").insert(ranked.map(([constructor_id, pts], i) => ({ constructor_id, position: i + 1, points: pts, is_final: false }))), "standings");

must(await db.from("races").update({ draft_unlocked: false }).lte("round", 6), "relock demo races");
console.log("Demo state ready: 5 rounds scored, Miami waiting on Christine's announcement.");
