import { describe, expect, it } from "vitest";
import {
  applyBoost, bestValuePick, buildRaceContext, finishPoints, mostPlacesGainedWinner, pickWinner, scoreDriver,
  scoreRace, scoreSeason, type PlayerRaceScore,
} from "./scoring";
import { settingsFromRows, DEFAULT_SETTINGS } from "./settings";
import { declare, driver, pick, players, race, result, S, sub } from "./test-helpers";
import type { Driver } from "./types";

// Brief §4.6 table: finish → [points, active-constructor points]
const TABLE: [number, number, number][] = [
  [1, 30, 35], [2, 23, 26], [3, 19, 22], [4, 17, 20], [5, 16, 18], [6, 15, 17], [7, 15, 17],
  [8, 14, 16], [9, 13, 15], [10, 12, 14], [11, 10, 12], [12, 9, 10], [13, 8, 9], [14, 7, 8],
  [15, 6, 7], [16, 3, 3], [17, 2, 2], [18, 1, 1], [19, 1, 1], [20, 1, 1], [21, 1, 1], [22, 1, 1],
];

describe("finishing points and the boost (§8.1)", () => {
  it.each(TABLE)("P%i scores %i, or %i boosted", (pos, pts, boosted) => {
    expect(finishPoints(pos)).toBe(pts);
    expect(applyBoost(pts, 15)).toBe(boosted);
    expect(applyBoost(pts, 15)).toBe(Math.floor((pts * 115 + 50) / 100));
  });

  it("DNF, DSQ and DNS score 0", () => {
    expect(finishPoints(null, "dnf")).toBe(0);
    expect(finishPoints(4, "dnf")).toBe(0); // classified on distance is still a DNF (decision 1)
    expect(finishPoints(3, "dsq")).toBe(0);
    expect(finishPoints(null, "dns")).toBe(0);
  });

  it("rounds half up with integers only (10 × 1.15 = 11.5 → 12)", () => {
    expect(applyBoost(10, 15)).toBe(12);
    expect(applyBoost(0, 15)).toBe(0);
    expect(() => applyBoost(-3, 15)).toThrow();
  });

  it("uses the boost percent from settings", () => {
    expect(applyBoost(30, 20)).toBe(36);
    expect(applyBoost(30, 0)).toBe(30);
  });
});

function ctxFor(drivers: Driver[], results: ReturnType<typeof result>[], overrides = [] as ReturnType<typeof sub>[], r = race("r1", 1), settings = S) {
  return buildRaceContext(r, new Map(drivers.map(d => [d.id, d])), overrides, results, settings);
}

describe("boost and bonuses", () => {
  const ham = driver("ham", "ferrari");
  it("boosts finishing points only, never bonuses", () => {
    const ctx = ctxFor([ham], [result("r1", "ham", 1, { pole: true, fastestLap: true })]);
    const s = scoreDriver("ham", "ferrari", ctx);
    expect(s.boosted).toBe(true);
    expect(s.finishScore).toBe(35);
    expect(s.total).toBe(35 + 5 + 3);
  });
  it("does not boost a driver from another constructor", () => {
    const ctx = ctxFor([ham], [result("r1", "ham", 1)]);
    expect(scoreDriver("ham", "mercedes", ctx).total).toBe(30);
  });
  it("only counts sprint bonuses on sprint weekends", () => {
    const res = [result("r1", "ham", 5, { sprintWin: true, sprintPole: true })];
    expect(scoreDriver("ham", null, ctxFor([ham], res)).total).toBe(16);
    expect(scoreDriver("ham", null, ctxFor([ham], res, [], race("r1", 1, { hasSprint: true }))).total).toBe(16 + 5 + 3);
  });
  it("gives most places gained to the driver marked for it, whatever the grid says", () => {
    const a = driver("a", null), b = driver("b", null);
    const ctx = ctxFor([a, b], [result("r1", "a", 3, { gridPosition: 20 }), result("r1", "b", 4, { gridPosition: 5, mostPlacesGained: true })]);
    const kinds = (id: string) => scoreDriver(id, null, ctx).bonuses.map(x => x.kind);
    expect([kinds("a"), kinds("b")]).toEqual([[], ["mostPlacesGained"]]);
  });
  it("gives top speed to every driver marked for it, finishers or not", () => {
    const [a, b, c] = ["a", "b", "c"].map(id => driver(id, null));
    const ctx = ctxFor([a, b, c], [result("r1", "a", 3, { topSpeed: true }), result("r1", "b", null, { topSpeed: true }), result("r1", "c", 1)]);
    const bonus = (id: string) => scoreDriver(id, null, ctx).bonuses.filter(x => x.kind === "topSpeed").map(x => x.points);
    expect([bonus("a"), bonus("b"), bonus("c")]).toEqual([[2], [2], []]);
  });
  it("uses bonus amounts from settings", () => {
    const s = settingsFromRows([{ key: "bonus_pole", value: 7 }, { key: "boost_pct", value: "x" }]);
    expect(s.poleBonus).toBe(7);
    expect(s.boostPct).toBe(DEFAULT_SETTINGS.boostPct);
    const ctx = ctxFor([ham], [result("r1", "ham", 2, { pole: true })], [], race("r1", 1), s);
    expect(scoreDriver("ham", null, ctx).total).toBe(23 + 7);
  });
});

describe("Lance Stroll (§8.2)", () => {
  const stroll = driver("stroll", "aston", { scoringRule: "stroll" });
  const yuki = driver("yuki", null, { active: false, isSubstitute: true, scoringRule: "double_sub" });
  const drv = driver("drv", "aston", { isSubstitute: true, active: false });

  it("scores a flat 6 when he finishes, never boosted", () => {
    const ctx = ctxFor([stroll], [result("r1", "stroll", 1)]);
    const s = scoreDriver("stroll", "aston", ctx);
    expect(s.finishScore).toBe(6);
    expect(s.boosted).toBe(false);
    expect(s.total).toBe(6);
  });
  it("scores −3 for a DNF, a DSQ and a DNS with no substitute", () => {
    for (const status of ["dnf", "dsq", "dns"] as const) {
      const ctx = ctxFor([stroll], [result("r1", "stroll", status === "dsq" ? 9 : null, { status })]);
      expect(scoreDriver("stroll", null, ctx).total).toBe(-3);
    }
  });
  it("still adds his bonuses", () => {
    const ctx = ctxFor([stroll], [result("r1", "stroll", 4, { pole: true, fastestLap: true })]);
    expect(scoreDriver("stroll", "aston", ctx).total).toBe(6 + 5 + 3);
    const dnf = ctxFor([stroll], [result("r1", "stroll", null, { pole: true })]);
    expect(scoreDriver("stroll", null, dnf).total).toBe(-3 + 5);
  });
  it("when he doesn't start and a substitute races, the substitute scores normally", () => {
    const ctx = ctxFor([stroll, drv], [result("r1", "drv", 4)], [sub("r1", "drv", "stroll")]);
    const s = scoreDriver("stroll", "aston", ctx);
    expect(s.substituted).toBe(true);
    expect(s.scoringDriverId).toBe("drv");
    expect(s.rule).toBe(null);
    expect(s.finishScore).toBe(20); // P4 boosted: the sub is in an Aston Martin
  });
  it("Yuki in Stroll's seat gets the Yuki rule, not the Stroll rule", () => {
    const ctx = ctxFor([stroll, yuki], [result("r1", "yuki", 10)], [sub("r1", "yuki", "stroll")]);
    const s = scoreDriver("stroll", null, ctx);
    expect(s.rule).toBe("double_sub");
    expect(s.total).toBe(24);
  });
});

describe("Yuki Tsunoda as a substitute (§8.3)", () => {
  const yuki = driver("yuki", null, { active: false, isSubstitute: true, scoringRule: "double_sub" });
  const tsu = driver("law", "rb");
  it("scores normally including boost and bonuses, then ×2", () => {
    const ctx = ctxFor([yuki, tsu], [result("r1", "yuki", 1, { fastestLap: true })], [sub("r1", "yuki", "law")]);
    const s = scoreDriver("law", "rb", ctx); // drafted Lawson; Yuki raced his Racing Bulls car
    expect(s.constructorId).toBe("rb");
    expect(s.boosted).toBe(true);
    expect(s.subtotal).toBe(35 + 3);
    expect(s.multiplier).toBe(2);
    expect(s.total).toBe(76);
  });
  it("also doubles when Yuki himself was drafted for a race he subs in", () => {
    const ctx = ctxFor([yuki, tsu], [result("r1", "yuki", 3)], [sub("r1", "yuki", "law")]);
    expect(scoreDriver("yuki", null, ctx).total).toBe(38);
  });
  it("does not double without a substitute appearance", () => {
    const ctx = ctxFor([yuki], [result("r1", "yuki", 3)]);
    expect(scoreDriver("yuki", null, ctx).total).toBe(19);
  });
});

describe("most places gained (§8.4)", () => {
  it("ties go to the driver who started lower", () => {
    const res = [
      result("r1", "a", 5, { gridPosition: 10 }), // +5
      result("r1", "b", 8, { gridPosition: 13 }), // +5, started lower
      result("r1", "c", 1, { gridPosition: 3 }),
    ];
    expect(mostPlacesGainedWinner(res)).toBe("b");
  });
  it("counts a pit-lane start as starting 22nd", () => {
    const res = [
      result("r1", "a", 12, { gridPosition: 20 }), // +8
      result("r1", "b", 14, { gridPosition: 5, pitLaneStart: true }), // 22 → 14: +8, started lower
    ];
    expect(mostPlacesGainedWinner(res)).toBe("b");
  });
  it("can't be won by a driver who didn't finish", () => {
    const res = [
      result("r1", "a", 5, { gridPosition: 22, status: "dnf" }),
      result("r1", "b", 9, { gridPosition: 11 }),
    ];
    expect(mostPlacesGainedWinner(res)).toBe("b");
  });
  it("needs a gain of at least one place", () => {
    expect(mostPlacesGainedWinner([result("r1", "a", 1, { gridPosition: 1 })])).toBe(null);
  });
});

function ps(playerId: string, total: number, bestFinish: number | null, worstFinish: number | null = bestFinish): PlayerRaceScore {
  return { playerId, activeConstructorId: null, drivers: [], total, bestFinish, worstFinish };
}

describe("race winner (§8.5)", () => {
  it("is the highest total", () => {
    expect(pickWinner([ps("steve", 90, 3), ps("trevor", 100, 9), ps("christine", 80, 1)])).toEqual({ winnerId: "trevor", decidedByTiebreak: false });
  });
  it("on level totals goes to the best Sunday finisher", () => {
    expect(pickWinner([ps("steve", 100, 4), ps("trevor", 100, 2), ps("christine", 99, 1)])).toEqual({ winnerId: "trevor", decidedByTiebreak: true });
  });
  it("scores a full race from picks and results", () => {
    const d = [driver("a", "x"), driver("b", "y"), driver("c", "z"), driver("d", "w")];
    const r = race("r1", 1);
    const results = [
      result("r1", "a", 1), // 30
      result("r1", "b", 2, { pole: true, fastestLap: true }), // 23 + 8 = 31
      result("r1", "c", 15), // 6
      result("r1", "d", 16), // 3
    ];
    const picks = [pick("r1", "steve", "a", 1), pick("r1", "steve", "c", 4), pick("r1", "trevor", "b", 2), pick("r1", "trevor", "d", 5)];
    // steve 30 + 6 = 36; trevor 31 + 3 = 34 → steve wins outright
    const ctx = buildRaceContext(r, new Map(d.map(x => [x.id, x])), [], results, S);
    const out = scoreRace(ctx, players, picks, []);
    expect(out.winnerId).toBe("steve");
    expect(out.scores.find(s => s.playerId === "christine")!.total).toBe(0);
  });
});

describe("season scoring", () => {
  it("only scores completed races and counts wins", () => {
    const d = [driver("a", "x"), driver("b", "y")];
    const races = [race("r1", 1), race("r2", 2, { status: "cancelled" }), race("r3", 3, { status: "scheduled" })];
    const results = [result("r1", "a", 1), result("r1", "b", 2), result("r2", "a", 1), result("r3", "a", 1)];
    const picks = [pick("r1", "steve", "a", 1), pick("r1", "trevor", "b", 2), pick("r2", "steve", "a", 1)];
    const season = scoreSeason({ players, races, drivers: d, overrides: [], results, picks, declarations: [declare("r1", "trevor", "y")], settings: S });
    expect(season.outcomes.map(o => o.raceId)).toEqual(["r1"]);
    expect(season.totals.get("steve")).toBe(30);
    expect(season.totals.get("trevor")).toBe(26);
    expect(season.standings[0]).toMatchObject({ playerId: "steve", wins: 1 });
  });
  it("finds the best value pick", () => {
    const d = [driver("a", "x"), driver("b", "y"), driver("c", "z")];
    const results = [result("r1", "a", 10), result("r1", "b", 5), result("r1", "c", 1)];
    const picks = [pick("r1", "steve", "a", 1), pick("r1", "trevor", "b", 2), pick("r1", "christine", "c", 3)];
    const out = scoreRace(buildRaceContext(race("r1", 1), new Map(d.map(x => [x.id, x])), [], results, S), players, picks, []);
    expect(bestValuePick(out, picks)).toEqual({ playerId: "christine", driverId: "c", pickNo: 3, scoreRank: 1 });
  });
});
