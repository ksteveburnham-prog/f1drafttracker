// Keeps supabase/seed.sql in step with the rules module, so the database
// defaults and the code's defaults can't drift apart.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SETTING_DEFS, settingsFromRows } from "./settings";

const seed = readFileSync(path.resolve(__dirname, "../../supabase/seed.sql"), "utf8");

describe("supabase/seed.sql", () => {
  it("seeds every setting with the rules module's default", () => {
    const rows = [...seed.matchAll(/\('([a-z0-9_]+)',\s*'(-?\d+)'\)/g)].map(m => ({ key: m[1], value: Number(m[2]) }));
    expect(rows.map(r => r.key).sort()).toEqual(SETTING_DEFS.map(d => d.key).sort());
    expect(settingsFromRows(rows)).toEqual(DEFAULT_SETTINGS);
  });

  it("seeds 24 rounds with 10 sprints, each locking before its race", () => {
    const races = [...seed.matchAll(/\((\d+),\s+'[^']+',\s+'[A-Z]{2}',\s+(true|false),\s+'([^']+)',\s+'([^']+)'\)/g)];
    expect(races).toHaveLength(24);
    expect(races.filter(r => r[2] === "true")).toHaveLength(10);
    for (const r of races) expect(Date.parse(r[3].replace(" ", "T"))).toBeLessThan(Date.parse(r[4].replace(" ", "T")));
  });

  it("seeds 22 race drivers plus Yuki as an inactive substitute", () => {
    const drivers = [...seed.matchAll(/\('([A-Z][^']+)',\s+(?:'[^']+'|null),\s+(?:\d+|null),\s+(true|false),\s+(true|false),/g)];
    expect(drivers.filter(d => d[2] === "true")).toHaveLength(22);
    expect(drivers.filter(d => d[2] === "false").map(d => d[1])).toEqual(["Yuki Tsunoda"]);
  });
});
