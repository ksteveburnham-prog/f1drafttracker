import { describe, expect, it } from "vitest";
import { constructorForm, formLevel } from "./form";
import { driver, race, result, sub } from "./test-helpers";

const drivers = [driver("lec", "fer"), driver("ham", "fer"), driver("yuki", null, { active: false })];
const races = [race("r1", 1), race("r2", 2), race("r3", 3), race("r4", 4), race("r5", 5, { status: "scheduled" })];

describe("constructor form gauge", () => {
  it("maps averages onto the six levels", () => {
    expect([3, 3.1, 6, 10, 14, 18, 18.5, null].map(formLevel)).toEqual([6, 5, 5, 4, 3, 2, 1, 0]);
  });

  it("is 'Under construction' with no completed race", () => {
    expect(constructorForm("fer", races, [], drivers, [])).toMatchObject({ level: 0, trend: null, tooltip: "Under construction" });
  });

  it("averages both cars over the last three races, a DNF counting as 22nd", () => {
    const results = [
      result("r1", "lec", 20), result("r1", "ham", 20), // dropped: older than 3 races
      result("r2", "lec", 2), result("r2", "ham", 4),
      result("r3", "lec", 1), result("r3", "ham", 3),
      result("r4", "lec", 2), result("r4", "ham", null), // DNF → 22
    ];
    const f = constructorForm("fer", races, results, drivers, []);
    expect(f.average).toBeCloseTo((2 + 4 + 1 + 3 + 2 + 22) / 6);
    expect(f.level).toBe(5);
    expect(f.dnfLastRace).toBe(true);
    expect(f.trend).toBe("down"); // last 12 vs before 2.5
  });

  it("shows an up arrow for 2+ places better and no arrow with one race", () => {
    const one = constructorForm("fer", races, [result("r1", "lec", 5), result("r1", "ham", 7)], drivers, []);
    expect(one.trend).toBe(null);
    const up = constructorForm("fer", races, [
      result("r1", "lec", 10), result("r1", "ham", 12), result("r2", "lec", 7), result("r2", "ham", 9),
    ], drivers, []);
    expect(up.trend).toBe("up");
    const steady = constructorForm("fer", races, [
      result("r1", "lec", 10), result("r1", "ham", 12), result("r2", "lec", 10), result("r2", "ham", 11),
    ], drivers, []);
    expect(steady.trend).toBe("steady");
  });

  it("counts a substitute's result for the team he drove for", () => {
    const f = constructorForm("fer", races, [result("r1", "lec", 1), result("r1", "yuki", 3)], drivers, [sub("r1", "yuki", "ham")]);
    expect(f.average).toBe(2);
  });
});
