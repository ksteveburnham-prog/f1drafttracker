// Writes to the database. Every function throws on error with a
// readable message; screens show it in a yellow-flag banner.
import { computeDraftOrder } from "../rules";
import { parseBundle, fetchBundle, findMeetingKey } from "./openf1";
import { requirePlayer } from "./auth";
import { supabase } from "./supabase";

/** Every write goes through here, so a signed-out click gets a clear message. */
function table(name) {
  requirePlayer();
  return supabase.from(name);
}

function check({ error }) {
  if (error) throw new Error(error.message);
}

// ── Season setup ──

export async function saveKarting(rankByPlayer, choice) {
  check(await table("karting_results").delete().not("player_id", "is", null));
  check(await table("karting_results").insert(Object.entries(rankByPlayer).map(([player_id, rank]) => ({ player_id, rank }))));
  check(await table("settings").upsert({ key: "karting_choice", value: choice }));
}

export async function pickConstructor(playerId, constructorId, pickNo) {
  check(await table("player_constructors").insert({ player_id: playerId, constructor_id: constructorId, pick_no: pickNo }));
}

export async function undoConstructorPick(pickNo) {
  check(await table("player_constructors").delete().eq("pick_no", pickNo));
}

// ── Weekly draft ──

/** The commissioner opens a race's draft. Until then the database refuses
 * announcements and picks. A second click keeps the first start time. */
export async function startDraft(raceId) {
  check(await table("races").update({ draft_started_at: new Date().toISOString() }).eq("id", raceId).is("draft_started_at", null));
}

/** Announce an active constructor. When this completes the set of three,
 * fix the pick order for the race (decision 12). */
export async function announce(data, derived, raceId, playerId, constructorId) {
  check(await table("active_constructor_declarations").upsert({ race_id: raceId, player_id: playerId, constructor_id: constructorId }));
  const { data: decl } = await table("active_constructor_declarations").select("player_id").eq("race_id", raceId);
  if ((decl ?? []).length === data.players.length) await fixDraftOrder(data, derived, raceId);
}

export async function fixDraftOrder(data, derived, raceId) {
  const race = data.races.find(r => r.id === raceId);
  const order = computeDraftOrder(race, data.races, derived.season.outcomeByRace, data.karting, data.kartingChoice);
  if (!order) throw new Error("Can't set the pick order yet: record the karting result first.");
  const res = await table("draft_orders").upsert({
    race_id: raceId, first_player_id: order.order[0], second_player_id: order.order[1], third_player_id: order.order[2], reason: order.reason,
  }, { onConflict: "race_id", ignoreDuplicates: true });
  check(res);
}

/** One pick, or two back to back; both are saved or neither is. */
export async function makePicks(raceId, playerId, picks) {
  check(await table("drafts").insert(picks.map(p => ({ race_id: raceId, player_id: playerId, driver_id: p.driverId, pick_no: p.pickNo }))));
}

export async function undoPick(raceId, pickNo) {
  check(await table("drafts").delete().eq("race_id", raceId).eq("pick_no", pickNo));
}

// ── Results ──

function toRow(raceId, r) {
  return {
    race_id: raceId, driver_id: r.driverId, status: r.status,
    finish_position: r.finishPosition || null, grid_position: r.gridPosition || null, pit_lane_start: !!r.pitLaneStart,
    pole: !!r.pole, fastest_lap: !!r.fastestLap, top_speed: !!r.topSpeed, most_places_gained: !!r.mostPlacesGained,
    sprint_win: !!r.sprintWin, sprint_pole: !!r.sprintPole,
  };
}

/** Replace a race's results and mark it complete. Scores recompute from
 * these rows (no results cutoff — brief §4.6.6). */
export async function saveResults(raceId, rows, source) {
  const keep = rows.map(r => r.driverId);
  // Only one driver a race can hold this, so clear the old holder first.
  check(await table("race_results").update({ most_places_gained: false }).eq("race_id", raceId).eq("most_places_gained", true));
  check(await table("race_results").upsert(rows.map(r => toRow(raceId, r)), { onConflict: "race_id,driver_id" }));
  if (keep.length) {
    check(await table("race_results").delete().eq("race_id", raceId).not("driver_id", "in", `(${keep.join(",")})`));
  }
  check(await table("races").update({ status: "complete", results_source: source, results_updated_at: new Date().toISOString() }).eq("id", raceId));
}

/** Fetch the race from OpenF1, parse and save it. A substitute needs no
 * mapping: the live data names him himself. */
export async function fetchResults(data, race) {
  const key = race.openf1MeetingKey ?? await findMeetingKey(race.raceAt);
  if (!key) throw new Error(`OpenF1 has no meeting for ${race.name} yet. Enter the results manually, or try again after the race.`);
  const bundle = await fetchBundle(key);
  if (!race.openf1MeetingKey) await table("races").update({ openf1_meeting_key: key }).eq("id", race.id);
  const { rows, unmatched } = parseBundle(bundle, data.drivers, { hasSprint: race.hasSprint });
  if (!rows.length) throw new Error(`${bundle.meetingName}: no classified cars found.`);
  await saveResults(race.id, rows, "openf1");
  return { count: rows.length, unmatched, meetingName: bundle.meetingName };
}

// ── Standings, settings, races, substitutes ──

export async function saveStandings(rows) {
  check(await table("constructor_standings").upsert(rows.map(r => ({
    constructor_id: r.constructorId, position: r.position, points: r.points, is_final: !!r.isFinal,
  }))));
}

export async function clearStandings() {
  check(await table("constructor_standings").delete().not("constructor_id", "is", null));
}

export async function saveSettings(values) {
  check(await table("settings").upsert(Object.entries(values).map(([key, value]) => ({ key, value }))));
}

export async function updateRace(raceId, patch) {
  check(await table("races").update(patch).eq("id", raceId));
}

export async function addSubstitute(raceId, driverId, replacesDriverId) {
  check(await table("race_driver_overrides").insert({ race_id: raceId, driver_id: driverId, replaces_driver_id: replacesDriverId, active: true }));
}

export async function removeOverride(id) {
  check(await table("race_driver_overrides").delete().eq("id", id));
}
