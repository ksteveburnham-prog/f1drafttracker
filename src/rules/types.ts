// Shared shapes for the 2027 rules engine. The data layer (src/lib/data.js)
// maps Supabase rows (snake_case) onto these before any rule runs.

export type Id = string;

/** How a driver's Grand Prix ended. "finished" means he took the chequered flag
 * (lapped cars included). Anything else is not a finish, even if F1 classifies
 * the car on distance — see docs/2027-decisions.md, decision 1. */
export type ResultStatus = "finished" | "dnf" | "dsq" | "dns";

export type RaceStatus = "scheduled" | "complete" | "cancelled";

/** Drivers with a house rule attached. */
export type ScoringRule = "stroll" | "double_sub";

export interface Player {
  id: Id;
  name: string;
  seat: number; // 0..2, fixes each player's colour
  isCommissioner?: boolean; // the one player who can start a draft
}

export interface Constructor {
  id: Id;
  name: string;
  color: string;
}

export interface Driver {
  id: Id;
  name: string;
  constructorId: Id | null;
  active: boolean;
  isSubstitute: boolean;
  number: number | null;
  scoringRule: ScoringRule | null;
}

export interface Race {
  id: Id;
  round: number;
  name: string;
  countryCode: string;
  raceAt: string; // ISO, UTC
  draftLockAt: string; // ISO, UTC
  hasSprint: boolean;
  status: RaceStatus;
  draftUnlocked: boolean;
  draftStartedAt: string | null; // set when the commissioner starts the draft
}

/** Per-race exception for one driver (2026 pattern, extended for 2027).
 * A substitute row has replacesDriverId set: he races that weekend in the
 * replaced driver's seat. Null columns fall back to the drivers row. */
export interface DriverOverride {
  raceId: Id;
  driverId: Id;
  constructorId: Id | null;
  active: boolean | null;
  replacesDriverId: Id | null;
}

export interface Declaration {
  raceId: Id;
  playerId: Id;
  constructorId: Id;
}

export interface DraftPick {
  raceId: Id;
  playerId: Id;
  driverId: Id;
  pickNo: number;
}

export interface RaceResult {
  raceId: Id;
  driverId: Id;
  status: ResultStatus;
  finishPosition: number | null; // official classification position
  gridPosition: number | null; // official starting grid slot
  pitLaneStart: boolean;
  pole: boolean;
  fastestLap: boolean;
  mostPlacesGained: boolean;
  topSpeed: boolean; // highest speed-trap reading; ties all get it
  sprintWin: boolean;
  sprintPole: boolean;
}

export interface ConstructorStanding {
  constructorId: Id;
  position: number;
  points: number;
  isFinal: boolean;
}

export interface PlayerConstructor {
  playerId: Id;
  constructorId: Id;
  pickNo: number;
}

export interface KartingResult {
  playerId: Id;
  rank: number; // 1 = fastest
}

export type KartingChoice = "constructor" | "race1";
