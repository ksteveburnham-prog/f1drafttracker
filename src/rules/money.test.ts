import { describe, expect, it } from "vitest";
import { computeLedger, propInputs, settlementSummary } from "./money";
import { S } from "./test-helpers";

const P = ["A", "B", "C"];
const winners = (a: number, b: number, c: number) => [...Array(a).fill("A"), ...Array(b).fill("B"), ...Array(c).fill("C")];

describe("money (§8.8, §8.9)", () => {
  it("passes the brief's worked example: +$305 / +$50 / −$355", () => {
    const ledger = computeLedger({
      players: P,
      raceWinners: winners(10, 8, 6),
      seasonTotals: { A: 2020, B: 1955, C: 1890 },
      prop1Owner: "A",
      prop2Points: { A: 400, B: 650, C: 300 },
      settings: S,
    });
    expect(ledger.nets).toEqual({ A: 305, B: 50, C: -355 });
    expect(ledger.netsByComponent.raceWins).toEqual({ A: 60, B: 0, C: -60 });
    expect(ledger.netsByComponent.points).toEqual({ A: 195, B: 0, C: -195 });
    expect(ledger.netsByComponent.prop1).toEqual({ A: 100, B: -50, C: -50 });
    expect(ledger.netsByComponent.prop2).toEqual({ A: -50, B: 100, C: -50 });
    // Head-to-head: B owes A $85, C owes A $220, C owes B $135.
    expect(ledger.pairwise.A).toEqual({ B: 85, C: 220 });
    expect(ledger.pairwise.B).toEqual({ A: -85, C: 135 });
    expect(ledger.pairwise.C).toEqual({ A: -220, B: -135 });
  });

  it("settles every pair at $1 per point of difference", () => {
    const l = computeLedger({ players: P, raceWinners: [], seasonTotals: { A: 100, B: 90, C: 100 }, settings: S });
    expect(l.flows.points.B).toEqual({ A: 10, C: 10 });
    expect(l.flows.points.A.C).toBe(0);
    expect(l.nets).toEqual({ A: 10, B: -20, C: 10 });
  });

  it("pays $10 from each other player per race win, and nothing for a race with no winner", () => {
    const l = computeLedger({ players: P, raceWinners: ["B", null], seasonTotals: {}, settings: S });
    expect(l.nets).toEqual({ A: -10, B: 20, C: -10 });
  });

  it("Prop 2 two-way tie: the third pays each tied player $25", () => {
    const l = computeLedger({ players: P, raceWinners: [], seasonTotals: {}, prop2Points: { A: 500, B: 500, C: 200 }, settings: S });
    expect(l.flows.prop2.C).toEqual({ A: 25, B: 25 });
    expect(l.nets).toEqual({ A: 25, B: 25, C: -50 });
    expect(l.prop2!.winners).toEqual(["A", "B"]);
  });

  it("Prop 2 three-way tie: nobody pays", () => {
    const l = computeLedger({ players: P, raceWinners: [], seasonTotals: {}, prop2Points: { A: 1, B: 1, C: 1 }, settings: S });
    expect(l.nets).toEqual({ A: 0, B: 0, C: 0 });
    expect(l.prop2!.winners).toEqual([]);
  });

  it("Prop 1: nobody pays when no player owns the champion", () => {
    const l = computeLedger({ players: P, raceWinners: [], seasonTotals: {}, prop1Owner: null, settings: S });
    expect(l.nets).toEqual({ A: 0, B: 0, C: 0 });
    expect(l.prop1).toEqual({ winners: [] });
  });

  it("uses money amounts from settings", () => {
    const l = computeLedger({
      players: P, raceWinners: ["A"], seasonTotals: { A: 10, B: 0, C: 0 },
      settings: { ...S, raceWinPayment: 20, dollarsPerPoint: 2 },
    });
    expect(l.nets).toEqual({ A: 40 + 40, B: -20 - 20, C: -20 - 20 });
  });
});

describe("settlement banner", () => {
  it("shows the leader and what the other two owe them head-to-head", () => {
    const ledger = computeLedger({
      players: P, raceWinners: winners(10, 8, 6), seasonTotals: { A: 2020, B: 1955, C: 1890 },
      prop1Owner: "A", prop2Points: { A: 400, B: 650, C: 300 }, settings: S,
    });
    expect(settlementSummary(ledger)).toEqual({ leaderId: "A", debts: [{ playerId: "B", owesLeader: 85 }, { playerId: "C", owesLeader: 220 }] });
  });
});

describe("prop inputs from constructor standings", () => {
  const own = [
    { playerId: "A", constructorId: "merc", pickNo: 1 }, { playerId: "A", constructorId: "haas", pickNo: 6 },
    { playerId: "B", constructorId: "mcl", pickNo: 2 }, { playerId: "B", constructorId: "audi", pickNo: 5 },
    { playerId: "C", constructorId: "fer", pickNo: 3 }, { playerId: "C", constructorId: "rb", pickNo: 4 },
  ];
  it("is empty until standings are entered", () => {
    expect(propInputs(P, [], own)).toEqual({ championId: null });
  });
  it("finds the champion's owner and each player's combined points", () => {
    const st = [
      { constructorId: "mcl", position: 1, points: 600, isFinal: true },
      { constructorId: "merc", position: 2, points: 600, isFinal: true }, // level on points: position decides
      { constructorId: "fer", position: 3, points: 400, isFinal: true },
      { constructorId: "haas", position: 7, points: 50, isFinal: true },
    ];
    expect(propInputs(P, st, own)).toEqual({ championId: "mcl", prop1Owner: "B", prop2Points: { A: 650, B: 600, C: 400 } });
  });
  it("reports an unowned champion as null", () => {
    expect(propInputs(P, [{ constructorId: "williams", position: 1, points: 500, isFinal: false }], own).prop1Owner).toBe(null);
  });
});
