import { describe, expect, it } from "vitest";
import {
  activeConstructorCap, computeDraftOrder, declarationOptions, draftBoardStatus, draftPool, isDraftLocked,
  kartingOrders, picksOnTheClock, snakeOrder, snakeSeat, startBlockedReason, usesLeft,
} from "./draft";
import type { RaceOutcome, PlayerRaceScore } from "./scoring";
import { declare, driver, pick, race, sub } from "./test-helpers";
import type { Race } from "./types";

describe("snake draft", () => {
  it("matches the brief's seat table", () => {
    const seats = [0, 1, 2].map(s => Array.from({ length: 21 }, (_, i) => i + 1).filter(p => snakeSeat(p) === s));
    expect(seats[0]).toEqual([1, 6, 7, 12, 13, 18, 19]);
    expect(seats[1]).toEqual([2, 5, 8, 11, 14, 17, 20]);
    expect(seats[2]).toEqual([3, 4, 9, 10, 15, 16, 21]);
  });
  it("builds 21 driver picks and a 1-2-3 / 3-2-1 constructor draft", () => {
    expect(snakeOrder(["a", "b", "c"], 7)).toHaveLength(21);
    expect(snakeOrder(["a", "b", "c"], 2).map(s => s.playerId)).toEqual(["a", "b", "c", "c", "b", "a"]);
  });
});

describe("karting qualifier", () => {
  const karting = [{ playerId: "trevor", rank: 1 }, { playerId: "christine", rank: 2 }, { playerId: "steve", rank: 3 }];
  it("fastest takes the first constructor pick and picks last in Race 1", () => {
    expect(kartingOrders(karting, "constructor")).toEqual({
      constructorOrder: ["trevor", "steve", "christine"],
      race1Order: ["christine", "steve", "trevor"],
    });
  });
  it("fastest takes the Race 1 first pick and picks last for constructors", () => {
    expect(kartingOrders(karting, "race1")).toEqual({
      constructorOrder: ["christine", "steve", "trevor"],
      race1Order: ["trevor", "steve", "christine"],
    });
  });
  it("needs all three results", () => {
    expect(kartingOrders(karting.slice(0, 2), "race1")).toBe(null);
  });
});

function ps(playerId: string, total: number, worstFinish: number | null, bestFinish: number | null = worstFinish): PlayerRaceScore {
  return { playerId, activeConstructorId: null, drivers: [], total, bestFinish, worstFinish };
}
function outcome(raceId: string, scores: PlayerRaceScore[], winnerId: string | null): RaceOutcome {
  return { raceId, round: 1, raceName: "Miami", scores, winnerId, decidedByTiebreak: false };
}

describe("weekly draft order", () => {
  const karting = [{ playerId: "trevor", rank: 1 }, { playerId: "christine", rank: 2 }, { playerId: "steve", rank: 3 }];
  const races: Race[] = [race("miami", 6, { name: "Miami" }), race("canada", 7, { status: "scheduled" })];

  it("lowest score picks first and the winner picks last", () => {
    const o = outcome("miami", [ps("steve", 120, 14), ps("trevor", 90, 18), ps("christine", 150, 12)], "christine");
    const d = computeDraftOrder(races[1], races, new Map([["miami", o]]), karting, "race1")!;
    expect(d.order).toEqual(["trevor", "steve", "christine"]);
    expect(d.reason).toEqual({ kind: "lowest", raceId: "miami", raceName: "Miami" });
  });

  it("a tie for lowest goes to whoever drafted the lowest-finishing finisher (§8.6)", () => {
    const o = outcome("miami", [ps("steve", 90, 14), ps("trevor", 90, 19), ps("christine", 150, 12)], "christine");
    const d = computeDraftOrder(races[1], races, new Map([["miami", o]]), karting, "race1")!;
    expect(d.order).toEqual(["trevor", "steve", "christine"]);
    expect(d.reason.kind).toBe("lowest-tiebreak-finisher");
  });

  it("a tied player with no finisher picks after one who has a finisher", () => {
    const o = outcome("miami", [ps("steve", 90, 3), ps("trevor", 90, null), ps("christine", 150, 12)], "christine");
    expect(computeDraftOrder(races[1], races, new Map([["miami", o]]), karting, "race1")!.order).toEqual(["steve", "trevor", "christine"]);
  });

  it("falls back to the slower karter when neither tied player has a finisher", () => {
    const o = outcome("miami", [ps("steve", 0, null), ps("trevor", 0, null), ps("christine", 150, 12)], "christine");
    const d = computeDraftOrder(races[1], races, new Map([["miami", o]]), karting, "race1")!;
    expect(d.order).toEqual(["steve", "trevor", "christine"]);
    expect(d.reason.kind).toBe("lowest-tiebreak-karting");
  });

  it("skips a cancelled race and uses the last scored one", () => {
    const rs = [race("miami", 6, { name: "Miami" }), race("canada", 7, { status: "cancelled" }), race("monaco", 8, { status: "scheduled" })];
    const o = outcome("miami", [ps("steve", 120, 14), ps("trevor", 90, 18), ps("christine", 150, 12)], "christine");
    expect(computeDraftOrder(rs[2], rs, new Map([["miami", o]]), karting, "race1")!.order[0]).toBe("trevor");
  });

  it("uses the karting result for Race 1", () => {
    const r1 = race("bahrain", 1, { status: "scheduled" });
    expect(computeDraftOrder(r1, [r1], new Map(), karting, "constructor")).toEqual({
      order: ["christine", "steve", "trevor"], reason: { kind: "karting" },
    });
  });
});

describe("active constructor (§8.7)", () => {
  const season = (n: number, cancelled = 0) => Array.from({ length: n }, (_, i) =>
    race(`r${i + 1}`, i + 1, { status: i < cancelled ? "cancelled" : "scheduled" }));

  it("caps each constructor at 12 in a 24-race season, rounding up", () => {
    expect(activeConstructorCap(season(24))).toBe(12);
    expect(activeConstructorCap(season(24, 1))).toBe(12); // 23 races → 12
    expect(activeConstructorCap(season(24, 2))).toBe(11);
  });

  it("only allows the other constructor once one reaches the cap", () => {
    const races = season(24);
    const decl = Array.from({ length: 12 }, (_, i) => declare(`r${i + 1}`, "steve", "merc"));
    const opts = declarationOptions("steve", "r13", ["merc", "haas"], decl, races);
    expect(opts).toEqual([
      { constructorId: "merc", used: 12, left: 0, allowed: false },
      { constructorId: "haas", used: 0, left: 12, allowed: true },
    ]);
  });

  it("does not count a cancelled race's announcement", () => {
    const races = season(24, 1); // r1 cancelled → cap 12
    const decl = Array.from({ length: 12 }, (_, i) => declare(`r${i + 1}`, "steve", "merc")); // r1..r12
    const opts = declarationOptions("steve", "r13", ["merc", "haas"], decl, races);
    expect(opts[0]).toMatchObject({ used: 11, allowed: true });
    expect(usesLeft("steve", ["merc", "haas"], decl, races)).toEqual([
      { constructorId: "merc", used: 11, left: 1 }, { constructorId: "haas", used: 0, left: 12 },
    ]);
  });

  it("re-announcing the same race doesn't count against itself", () => {
    const races = season(24);
    const decl = Array.from({ length: 12 }, (_, i) => declare(`r${i + 1}`, "steve", "merc"));
    expect(declarationOptions("steve", "r12", ["merc", "haas"], decl, races)[0].allowed).toBe(true);
  });

  it("keeps the draft board closed until all three have announced", () => {
    const ids = ["steve", "trevor", "christine"];
    expect(draftBoardStatus("r1", ids, [declare("r1", "steve", "merc"), declare("r2", "trevor", "rb")]))
      .toEqual({ open: false, waitingFor: ["trevor", "christine"] });
    expect(draftBoardStatus("r1", ids, ids.map(p => declare("r1", p, "x"))).open).toBe(true);
  });
});

describe("draft pool and lock", () => {
  const drivers = [
    driver("stroll", "aston"), driver("alo", "aston"),
    driver("yuki", null, { active: false, isSubstitute: true }),
  ];
  it("swaps in a substitute entered before the draft", () => {
    const pool = draftPool("r1", drivers, [sub("r1", "yuki", "stroll")], []);
    expect(pool.map(d => d.id).sort()).toEqual(["alo", "yuki"]);
  });
  it("leaves the substitute out if the replaced driver was already drafted", () => {
    const pool = draftPool("r1", drivers, [sub("r1", "yuki", "stroll")], [pick("r1", "steve", "stroll", 1)]);
    expect(pool.map(d => d.id)).toEqual(["alo"]);
  });
  it("leaves out inactive drivers and drafted drivers", () => {
    expect(draftPool("r1", drivers, [], [pick("r1", "steve", "alo", 1)]).map(d => d.id)).toEqual(["stroll"]);
  });
  it("locks at draft_lock_at unless unlocked", () => {
    const r = race("r1", 1, { draftLockAt: "2027-03-12T15:30:00Z" });
    expect(isDraftLocked(r, Date.parse("2027-03-12T15:29:59Z"))).toBe(false);
    expect(isDraftLocked(r, Date.parse("2027-03-12T15:30:00Z"))).toBe(true);
    expect(isDraftLocked({ ...r, draftUnlocked: true }, Date.parse("2027-03-13T00:00:00Z"))).toBe(false);
  });
});

describe("back-to-back picks", () => {
  const slots = snakeOrder(["a", "b", "c"], 7);
  const open = (made: number) => picksOnTheClock(slots, n => n <= made).map(s => s.pickNo);
  it("offers both picks at the turn of the snake, and one otherwise", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(open)).toEqual([[1], [2], [3, 4], [4], [5], [6, 7], [7]]);
    expect(open(20)).toEqual([21]);
    expect(open(21)).toEqual([]);
  });
});

describe("starting a draft", () => {
  const before = Date.parse("2027-03-01T00:00:00Z");
  const at = { draftLockAt: "2027-03-12T15:30:00Z", status: "scheduled" as const };
  const r1 = race("r1", 1, at), r2 = race("r2", 2, at);
  it("allows only the next race, once, before the lock", () => {
    expect(startBlockedReason(r1, [r1, r2], before)).toBeNull();
    expect(startBlockedReason(r2, [r1, r2], before)).toContain("once r1 is finished".replace("r1", r1.name));
    expect(startBlockedReason(r2, [{ ...r1, status: "complete" }, r2], before)).toBeNull();
    expect(startBlockedReason(r2, [{ ...r1, status: "cancelled" }, r2], before)).toBeNull();
    expect(startBlockedReason({ ...r1, draftStartedAt: "2027-03-01T00:00:00Z" }, [r1], before)).toContain("already started");
    expect(startBlockedReason(r1, [r1], Date.parse("2027-03-13T00:00:00Z"))).toContain("locked");
    expect(startBlockedReason({ ...r1, status: "complete" }, [r1], before)).toContain("complete");
  });
});
