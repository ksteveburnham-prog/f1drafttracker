// Every amount marked as editable (the gear symbol) in the brief. Stored in the `settings` table
// (key → jsonb value) and edited on the Settings tab. Changing one
// recalculates the whole season (decision: small defaults).

export interface Settings {
  boostPct: number;
  poleBonus: number;
  fastestLapBonus: number;
  topSpeedBonus: number;
  mostPlacesGainedBonus: number;
  sprintWinBonus: number;
  sprintPoleBonus: number;
  strollFinishedPoints: number;
  strollDnfPoints: number;
  doubleSubMultiplier: number;
  raceWinPayment: number;
  dollarsPerPoint: number;
  prop1Payment: number;
  prop2Payment: number;
  prop2TiePayment: number;
}

export interface SettingDef {
  key: string; // settings.key in the database
  field: keyof Settings;
  label: string;
  group: "Scoring" | "Bonuses" | "House rules" | "Money";
  min: number;
  max: number;
  unit?: string;
}

export const SETTING_DEFS: readonly SettingDef[] = [
  { key: "boost_pct", field: "boostPct", label: "Active-constructor boost", group: "Scoring", min: 0, max: 100, unit: "%" },
  { key: "bonus_pole", field: "poleBonus", label: "Pole", group: "Bonuses", min: 0, max: 50, unit: "pts" },
  { key: "bonus_fastest_lap", field: "fastestLapBonus", label: "Fastest lap", group: "Bonuses", min: 0, max: 50, unit: "pts" },
  { key: "bonus_top_speed", field: "topSpeedBonus", label: "Top speed", group: "Bonuses", min: 0, max: 50, unit: "pts" },
  { key: "bonus_most_places_gained", field: "mostPlacesGainedBonus", label: "Most places gained", group: "Bonuses", min: 0, max: 50, unit: "pts" },
  { key: "bonus_sprint_win", field: "sprintWinBonus", label: "Sprint win", group: "Bonuses", min: 0, max: 50, unit: "pts" },
  { key: "bonus_sprint_pole", field: "sprintPoleBonus", label: "Sprint pole", group: "Bonuses", min: 0, max: 50, unit: "pts" },
  { key: "stroll_finished_points", field: "strollFinishedPoints", label: "Stroll finishes", group: "House rules", min: -50, max: 50, unit: "pts" },
  { key: "stroll_dnf_points", field: "strollDnfPoints", label: "Stroll DNF / DSQ / DNS", group: "House rules", min: -50, max: 50, unit: "pts" },
  { key: "double_sub_multiplier", field: "doubleSubMultiplier", label: "Yuki substitute multiplier", group: "House rules", min: 1, max: 5, unit: "×" },
  { key: "money_race_win", field: "raceWinPayment", label: "Race win, from each player", group: "Money", min: 0, max: 1000, unit: "$" },
  { key: "money_per_point", field: "dollarsPerPoint", label: "Per point of season difference", group: "Money", min: 0, max: 100, unit: "$" },
  { key: "money_prop1", field: "prop1Payment", label: "Prop 1, from each player", group: "Money", min: 0, max: 1000, unit: "$" },
  { key: "money_prop2", field: "prop2Payment", label: "Prop 2, from each player", group: "Money", min: 0, max: 1000, unit: "$" },
  { key: "money_prop2_tie", field: "prop2TiePayment", label: "Prop 2 two-way tie, to each", group: "Money", min: 0, max: 1000, unit: "$" },
];

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  boostPct: 15,
  poleBonus: 5,
  fastestLapBonus: 3,
  topSpeedBonus: 2,
  mostPlacesGainedBonus: 2,
  sprintWinBonus: 5,
  sprintPoleBonus: 3,
  strollFinishedPoints: 6,
  strollDnfPoints: -3,
  doubleSubMultiplier: 2,
  raceWinPayment: 10,
  dollarsPerPoint: 1,
  prop1Payment: 50,
  prop2Payment: 50,
  prop2TiePayment: 25,
});

/** Settings must be whole numbers: scoring never uses floats. */
export function isValidSettingValue(def: SettingDef, value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= def.min && value <= def.max;
}

/** Build Settings from database rows. Unknown keys are ignored; missing or
 * invalid values fall back to the defaults. */
export function settingsFromRows(rows: ReadonlyArray<{ key: string; value: unknown }> | null | undefined): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const row of rows ?? []) {
    const def = SETTING_DEFS.find(d => d.key === row.key);
    if (!def) continue;
    const v = typeof row.value === "string" ? Number(row.value) : row.value;
    if (isValidSettingValue(def, v)) out[def.field] = v;
  }
  return out;
}
