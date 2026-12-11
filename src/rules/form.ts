// Constructor form gauge (brief §6.3): average finish of both cars over the
// constructor's last 3 completed Grands Prix. A non-finish counts as 22nd.

import { effectiveConstructor, GRID_SIZE } from "./scoring";
import type { Driver, DriverOverride, Id, Race, RaceResult } from "./types";

export type FormLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = no completed race
export type FormTrend = "up" | "down" | "steady";

export interface ConstructorForm {
  level: FormLevel;
  average: number | null;
  trend: FormTrend | null; // null until 2 races of data
  dnfLastRace: boolean;
  tooltip: string;
  racesUsed: number;
}

export const FORM_TOOLTIPS: Record<FormLevel, string> = {
  6: "Dominant — bow down",
  5: "Podium threat — rocket ship",
  4: "Points machine — so close",
  3: "Midfield — snooze",
  2: "Backmarker — clown car",
  1: "Struggling — dumpster fire",
  0: "Under construction",
};

export function formLevel(average: number | null): FormLevel {
  if (average == null) return 0;
  if (average <= 3) return 6;
  if (average <= 6) return 5;
  if (average <= 10) return 4;
  if (average <= 14) return 3;
  if (average <= 18) return 2;
  return 1;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function constructorForm(
  constructorId: Id, races: readonly Race[], results: readonly RaceResult[],
  drivers: readonly Driver[], overrides: readonly DriverOverride[],
): ConstructorForm {
  const byId = new Map(drivers.map(d => [d.id, d]));
  const perRace: { positions: number[]; dnf: boolean }[] = [];
  const completed = [...races].filter(r => r.status === "complete").sort((a, b) => a.round - b.round);
  for (const race of completed) {
    const rows = results.filter(r => r.raceId === race.id
      && effectiveConstructor(byId.get(r.driverId), race.id, overrides, byId) === constructorId);
    if (!rows.length) continue;
    perRace.push({
      positions: rows.map(r => (r.status === "finished" && r.finishPosition != null ? r.finishPosition : GRID_SIZE)),
      dnf: rows.some(r => r.status !== "finished"),
    });
  }
  const recent = perRace.slice(-3);
  if (!recent.length) {
    return { level: 0, average: null, trend: null, dnfLastRace: false, tooltip: FORM_TOOLTIPS[0], racesUsed: 0 };
  }
  const average = mean(recent.flatMap(r => r.positions));
  const level = formLevel(average);

  let trend: FormTrend | null = null;
  if (recent.length >= 2) {
    const last = mean(recent[recent.length - 1].positions);
    const before = mean(recent.slice(0, -1).map(r => mean(r.positions)));
    const gain = before - last; // positive = finishing higher
    trend = gain >= 2 ? "up" : gain <= -2 ? "down" : "steady";
  }
  const dnfLastRace = recent[recent.length - 1].dnf;
  return { level, average, trend, dnfLastRace, tooltip: FORM_TOOLTIPS[level], racesUsed: recent.length };
}
