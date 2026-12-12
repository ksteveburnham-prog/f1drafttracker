// Builders for the rules tests. Not used by the app.
import { DEFAULT_SETTINGS, type Settings } from "./settings";
import type { Declaration, Driver, DriverOverride, DraftPick, Player, Race, RaceResult, ResultStatus } from "./types";

export const S: Settings = { ...DEFAULT_SETTINGS };

export const players: Player[] = [
  { id: "steve", name: "Steve", seat: 0 },
  { id: "trevor", name: "Trevor", seat: 1 },
  { id: "christine", name: "Christine", seat: 2 },
];

export function driver(id: string, constructorId: string | null, extra: Partial<Driver> = {}): Driver {
  return { id, name: id, constructorId, active: true, isSubstitute: false, number: null, scoringRule: null, ...extra };
}

export function race(id: string, round: number, extra: Partial<Race> = {}): Race {
  return {
    id, round, name: id, countryCode: "GB", raceAt: "2027-07-04T14:00:00Z", draftLockAt: "2027-07-02T15:30:00Z",
    hasSprint: false, status: "complete", draftUnlocked: false, draftStartedAt: null, ...extra,
  };
}

export function result(raceId: string, driverId: string, finishPosition: number | null, extra: Partial<RaceResult> = {}): RaceResult {
  const status: ResultStatus = extra.status ?? (finishPosition == null ? "dnf" : "finished");
  return {
    raceId, driverId, status, finishPosition, gridPosition: null, pitLaneStart: false, pole: false, fastestLap: false,
    topSpeed: false, mostPlacesGained: false, sprintWin: false, sprintPole: false, ...extra,
  };
}

export function pick(raceId: string, playerId: string, driverId: string, pickNo: number): DraftPick {
  return { raceId, playerId, driverId, pickNo };
}

export function declare(raceId: string, playerId: string, constructorId: string): Declaration {
  return { raceId, playerId, constructorId };
}

export function sub(raceId: string, driverId: string, replacesDriverId: string, constructorId: string | null = null): DriverOverride {
  return { raceId, driverId, replacesDriverId, constructorId, active: true };
}
