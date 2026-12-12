import { describe, expect, it } from "vitest";
import { parseBundle, REPLAY_ALIASES, type OpenF1Bundle } from "./openf1";
import china from "../fixtures/openf1-2026/1280.json";
import monaco from "../fixtures/openf1-2026/1286.json";

const GRID = [
  "Kimi Antonelli", "George Russell", "Lewis Hamilton", "Charles Leclerc", "Max Verstappen", "Isack Hadjar",
  "Lando Norris", "Oscar Piastri", "Liam Lawson", "Arvid Lindblad", "Pierre Gasly", "Franco Colapinto",
  "Ollie Bearman", "Rafael Camara", "Nico Hulkenberg", "Gabriel Bortoleto", "Carlos Sainz", "Alex Albon",
  "Fernando Alonso", "Lance Stroll", "Sergio Perez", "Valtteri Bottas", "Yuki Tsunoda",
].map(name => ({ id: name, name }));

describe("OpenF1 replay parser", () => {
  it("maps all 22 cars of a 2026 race onto the 2027 grid", () => {
    const { rows, unmatched } = parseBundle(china as unknown as OpenF1Bundle, GRID, { hasSprint: true, aliases: REPLAY_ALIASES });
    expect(unmatched).toEqual([]);
    expect(rows).toHaveLength(22);
    expect(rows.find(r => r.driverId === "Rafael Camara")).toBeTruthy(); // Ocon's car
  });

  it("reads status, grid, pole, sprint and the single fastest lap", () => {
    const { rows } = parseBundle(china as unknown as OpenF1Bundle, GRID, { hasSprint: true, aliases: REPLAY_ALIASES });
    const winner = rows.find(r => r.finishPosition === 1)!;
    expect(winner).toMatchObject({ driverId: "Kimi Antonelli", status: "finished", gridPosition: 1, pole: true });
    expect(rows.filter(r => r.status === "dns").map(r => r.driverId).sort())
      .toEqual(["Alex Albon", "Gabriel Bortoleto", "Lando Norris", "Oscar Piastri"]);
    expect(rows.filter(r => r.fastestLap)).toHaveLength(1);
    expect(rows.filter(r => r.sprintWin)).toHaveLength(1);
    expect(rows.filter(r => r.sprintPole)).toHaveLength(1);
    expect(rows.filter(r => r.topSpeed)).toHaveLength(1);
    expect(rows.filter(r => r.mostPlacesGained)).toHaveLength(1);
  });

  it("treats a car classified on distance but retired as a DNF (decision 1)", () => {
    const { rows } = parseBundle(monaco as unknown as OpenF1Bundle, GRID, { hasSprint: false, aliases: REPLAY_ALIASES });
    expect(rows.find(r => r.driverId === "Carlos Sainz")).toMatchObject({ status: "dnf", finishPosition: 16 });
  });

  it("ignores sprint data on a non-sprint weekend and reports unknown drivers", () => {
    const { rows, unmatched } = parseBundle(china as unknown as OpenF1Bundle, GRID.filter(d => d.name !== "Lance Stroll"), { hasSprint: false });
    expect(rows.some(r => r.sprintWin || r.sprintPole)).toBe(false);
    expect(unmatched).toEqual(expect.arrayContaining(["#31 Esteban Ocon", "#18 Lance Stroll"]));
  });

  it("can replay one driver's car as a substitute", () => {
    const { rows } = parseBundle(china as unknown as OpenF1Bundle, GRID, { hasSprint: true, aliases: { ...REPLAY_ALIASES, Stroll: "Yuki Tsunoda" } });
    expect(rows.find(r => r.driverId === "Yuki Tsunoda")).toBeTruthy();
    expect(rows.find(r => r.driverId === "Lance Stroll")).toBeUndefined();
  });
});
