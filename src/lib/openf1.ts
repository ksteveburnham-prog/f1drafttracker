// OpenF1 results (brief §4.7). One "bundle" shape for live 2027 data and the
// replayed 2026 fixtures, and one parser that turns a bundle into
// race_results rows. Scoring happens later, in src/rules/.
//
// What OpenF1 supplies, and what it can't:
//   finishing order + DNF/DNS/DSQ  session_result (Race)
//   starting grid                  starting_grid (keyed by the Qualifying session)
//   pole                           session_result (Qualifying), P1
//   fastest lap, top speed         laps: lap_duration, st_speed
//   sprint win / sprint pole       session_result (Sprint / Sprint Qualifying), P1
//   most places gained             worked out from grid and finish. Pit-lane starts are
//                                  NOT supplied and the grid may list such a driver
//                                  mid-field, so check the tick when there was one.

import { mostPlacesGainedWinner } from "../rules/scoring";
import type { ResultStatus } from "../rules/types";

export const OPENF1 = "https://api.openf1.org/v1";

export interface BundleDriver { number: number; firstName: string; lastName: string; team: string }
export interface BundleResult { number: number; position: number | null; dnf: boolean; dns: boolean; dsq: boolean; laps: number | null }
export interface BundlePlace { number: number; position: number | null }

export interface OpenF1Bundle {
  source: "openf1";
  year: number;
  meetingKey: number;
  meetingName: string;
  raceDate: string;
  drivers: BundleDriver[];
  result: BundleResult[];
  grid: BundlePlace[];
  qualifying: BundlePlace[];
  /** [driver_number, lap_duration, st_speed] */
  laps: [number, number | null, number | null][];
  sprint: BundlePlace[];
  sprintQualifying: BundlePlace[];
}

export interface ParsedResult {
  driverId: string;
  status: ResultStatus;
  finishPosition: number | null;
  gridPosition: number | null;
  pitLaneStart: boolean;
  pole: boolean;
  fastestLap: boolean;
  mostPlacesGained: boolean;
  topSpeed: boolean;
  sprintWin: boolean;
  sprintPole: boolean;
}

export interface ParseOptions {
  hasSprint: boolean;
  /** Last name in the bundle → driver name in our grid (replays: Ocon → Camara). */
  aliases?: Record<string, string>;
}

export function normalizeName(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

const lastName = (fullName: string) => normalizeName(fullName.split(/\s+/).slice(-1)[0] ?? "");

export function parseBundle(
  bundle: OpenF1Bundle, drivers: ReadonlyArray<{ id: string; name: string }>, opts: ParseOptions,
): { rows: ParsedResult[]; unmatched: string[] } {
  const byLast = new Map(drivers.map(d => [lastName(d.name), d.id]));
  const byName = new Map(drivers.map(d => [normalizeName(d.name), d.id]));
  const aliases = Object.fromEntries(Object.entries(opts.aliases ?? {}).map(([k, v]) => [normalizeName(k), v]));
  const idByNumber = new Map<number, string>();
  const unmatched: string[] = [];
  for (const d of bundle.drivers) {
    const last = normalizeName(d.lastName);
    const alias = aliases[last];
    const id = alias ? byName.get(normalizeName(alias)) ?? byLast.get(lastName(alias)) : byLast.get(last);
    if (id) idByNumber.set(d.number, id);
    else unmatched.push(`#${d.number} ${d.firstName} ${d.lastName}`);
  }

  const p1 = (places: BundlePlace[]) => places.find(p => p.position === 1)?.number ?? null;
  const pole = p1(bundle.qualifying);
  const sprintWin = opts.hasSprint ? p1(bundle.sprint) : null;
  const sprintPole = opts.hasSprint ? p1(bundle.sprintQualifying) : null;

  let fastest: { n: number; t: number } | null = null;
  const topSpeed = new Map<number, number>();
  for (const [n, dur, st] of bundle.laps) {
    if (dur != null && dur > 0 && (!fastest || dur < fastest.t)) fastest = { n, t: dur };
    if (st != null && st > (topSpeed.get(n) ?? -1)) topSpeed.set(n, st);
  }
  const grid = new Map(bundle.grid.map(g => [g.number, g.position]));

  // The fastest reading among drivers on our grid; everyone who ties gets it.
  const best = Math.max(...bundle.result.filter(r => idByNumber.has(r.number)).map(r => topSpeed.get(r.number) ?? -1));

  const rows: ParsedResult[] = [];
  for (const r of bundle.result) {
    const driverId = idByNumber.get(r.number);
    if (!driverId) continue;
    const status: ResultStatus = r.dsq ? "dsq" : r.dns ? "dns" : r.dnf || r.position == null ? "dnf" : "finished";
    rows.push({
      driverId,
      status,
      finishPosition: r.position ?? null,
      gridPosition: grid.get(r.number) ?? null,
      pitLaneStart: false,
      pole: r.number === pole,
      fastestLap: r.number === fastest?.n,
      mostPlacesGained: false,
      topSpeed: topSpeed.has(r.number) && topSpeed.get(r.number) === best,
      sprintWin: r.number === sprintWin,
      sprintPole: r.number === sprintPole,
    });
  }
  const gained = mostPlacesGainedWinner(rows);
  for (const r of rows) r.mostPlacesGained = r.driverId === gained;
  return { rows, unmatched };
}

// ── Live fetch (browser or Node) ──

type Fetch = typeof fetch;

async function get<T>(endpoint: string, params: Record<string, string | number>, f: Fetch): Promise<T[]> {
  const url = `${OPENF1}/${endpoint}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await f(url);
    if (res.status === 429) { await new Promise(r => setTimeout(r, 2000 * attempt)); continue; }
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`OpenF1 ${endpoint} returned ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : [];
  }
  throw new Error(`OpenF1 is rate-limiting requests; try again in a minute`);
}

/** Find the OpenF1 meeting for a race weekend by date. */
export async function findMeetingKey(raceAtIso: string, f: Fetch = fetch): Promise<number | null> {
  const raceAt = Date.parse(raceAtIso);
  const year = new Date(raceAt).getUTCFullYear();
  const meetings = await get<{ meeting_key: number; meeting_name: string; date_start: string }>("meetings", { year }, f);
  const match = meetings.find(m => {
    const start = Date.parse(m.date_start);
    return !/testing/i.test(m.meeting_name) && start <= raceAt && raceAt - start < 5 * 86400000;
  });
  return match?.meeting_key ?? null;
}

interface Session { session_key: number; session_name: string; year: number; country_name: string; location: string; date_start: string }

export async function fetchBundle(meetingKey: number, f: Fetch = fetch): Promise<OpenF1Bundle> {
  const sessions = await get<Session>("sessions", { meeting_key: meetingKey }, f);
  const key = (name: string) => sessions.find(s => s.session_name === name)?.session_key ?? null;
  const race = key("Race"), quali = key("Qualifying"), sprint = key("Sprint"), sprintQuali = key("Sprint Qualifying");
  const meeting = sessions.find(s => s.session_name === "Race");
  if (!race || !meeting) throw new Error(`OpenF1 has no Race session for meeting ${meetingKey} yet`);
  type D = { driver_number: number; first_name: string; last_name: string; team_name: string };
  type R = { driver_number: number; position: number | null; dnf?: boolean; dns?: boolean; dsq?: boolean; number_of_laps?: number | null };
  type L = { driver_number: number; lap_duration: number | null; st_speed: number | null };
  const drivers = await get<D>("drivers", { session_key: race }, f);
  const result = await get<R>("session_result", { session_key: race }, f);
  const grid = quali ? await get<R>("starting_grid", { session_key: quali }, f) : [];
  const qualifying = quali ? await get<R>("session_result", { session_key: quali }, f) : [];
  const laps = await get<L>("laps", { session_key: race }, f);
  const sprintRes = sprint ? await get<R>("session_result", { session_key: sprint }, f) : [];
  const sprintQualiRes = sprintQuali ? await get<R>("session_result", { session_key: sprintQuali }, f) : [];
  if (!result.length) throw new Error(`OpenF1 has no classification for ${meeting.location} (${meeting.country_name}) yet — the race may not be finished`);
  const place = (rows: R[]) => rows.map(r => ({ number: r.driver_number, position: r.position ?? null }));
  return {
    source: "openf1",
    year: meeting.year,
    meetingKey,
    meetingName: `${meeting.country_name} (${meeting.location})`,
    raceDate: meeting.date_start,
    drivers: drivers.map(d => ({ number: d.driver_number, firstName: d.first_name, lastName: d.last_name, team: d.team_name })),
    result: result.map(r => ({ number: r.driver_number, position: r.position ?? null, dnf: !!r.dnf, dns: !!r.dns, dsq: !!r.dsq, laps: r.number_of_laps ?? null })),
    grid: place(grid),
    qualifying: place(qualifying),
    laps: laps.filter(l => l.lap_duration != null || l.st_speed != null).map(l => [l.driver_number, l.lap_duration, l.st_speed]),
    sprint: place(sprintRes),
    sprintQualifying: place(sprintQualiRes),
  };
}

/** Replay fixtures: 2026 OpenF1 data captured by scripts/build-replay-fixtures.ts. */
const fixtures = import.meta.glob<OpenF1Bundle>("../fixtures/openf1-2026/*.json", { import: "default" });

export async function loadReplayBundle(meetingKey: number): Promise<OpenF1Bundle> {
  const loader = fixtures[`../fixtures/openf1-2026/${meetingKey}.json`];
  if (!loader) throw new Error(`No replay fixture for 2026 meeting ${meetingKey}`);
  return loader();
}

export const REPLAY_MEETINGS: readonly number[] = Object.keys(fixtures)
  .map(k => Number(k.match(/(\d+)\.json$/)?.[1]))
  .filter(Number.isFinite)
  .sort();

/** 2026 drivers who aren't on the 2027 grid, replayed onto 2027 seats. */
export const REPLAY_ALIASES: Record<string, string> = { Ocon: "Rafael Camara" };
