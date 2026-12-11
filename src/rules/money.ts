// Money rules (brief §5), settled once after the final race. The Ledger tab
// shows the same calculation as "if the season ended today".

import type { Settings } from "./settings";
import type { ConstructorStanding, Id, PlayerConstructor } from "./types";

export type MoneyComponent = "raceWins" | "points" | "prop1" | "prop2";
export const MONEY_COMPONENTS: readonly MoneyComponent[] = ["raceWins", "points", "prop1", "prop2"];

/** flow[from][to] = dollars `from` pays `to`. */
export type Flow = Record<Id, Record<Id, number>>;

export interface PropResult { winners: Id[]; constructorId?: Id | null; combined?: Record<Id, number> }

export interface Ledger {
  players: Id[];
  flows: Record<MoneyComponent, Flow>;
  /** pairwise[a][b] > 0 means b owes a that much, all components combined. */
  pairwise: Record<Id, Record<Id, number>>;
  nets: Record<Id, number>;
  netsByComponent: Record<MoneyComponent, Record<Id, number>>;
  prop1: PropResult | null; // null: no standings entered yet
  prop2: PropResult | null;
}

export interface MoneyInput {
  players: readonly Id[];
  /** Winner of each completed race (null = no winner, nobody pays). */
  raceWinners: readonly (Id | null)[];
  seasonTotals: ReadonlyMap<Id, number> | Readonly<Record<Id, number>>;
  /** Owner of the Constructors' Champion, null if unowned, undefined if not known yet. */
  prop1Owner?: Id | null;
  /** Combined official points of each player's two constructors; undefined if not known yet. */
  prop2Points?: Readonly<Record<Id, number>>;
  settings: Pick<Settings, "raceWinPayment" | "dollarsPerPoint" | "prop1Payment" | "prop2Payment" | "prop2TiePayment">;
}

function emptyFlow(players: readonly Id[]): Flow {
  const f: Flow = {};
  for (const a of players) { f[a] = {}; for (const b of players) if (a !== b) f[a][b] = 0; }
  return f;
}

function pay(flow: Flow, from: Id, to: Id, amount: number) {
  if (from === to || amount === 0) return;
  flow[from][to] += amount;
}

function totalOf(totals: MoneyInput["seasonTotals"], id: Id): number {
  return totals instanceof Map ? (totals.get(id) ?? 0) : ((totals as Record<Id, number>)[id] ?? 0);
}

export function computeLedger(input: MoneyInput): Ledger {
  const { players, settings: s } = input;
  const flows: Record<MoneyComponent, Flow> = {
    raceWins: emptyFlow(players), points: emptyFlow(players), prop1: emptyFlow(players), prop2: emptyFlow(players),
  };

  // Race win: the winner gets the fee from each of the other two.
  for (const w of input.raceWinners) {
    if (!w) continue;
    for (const p of players) pay(flows.raceWins, p, w, s.raceWinPayment);
  }

  // Season points: every pair settles $ per point of difference.
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const diff = totalOf(input.seasonTotals, a) - totalOf(input.seasonTotals, b);
      if (diff > 0) pay(flows.points, b, a, diff * s.dollarsPerPoint);
      else if (diff < 0) pay(flows.points, a, b, -diff * s.dollarsPerPoint);
    }
  }

  // Prop 1: owner of the Constructors' Champion gets paid by each other player.
  let prop1: PropResult | null = null;
  if (input.prop1Owner !== undefined) {
    prop1 = { winners: input.prop1Owner ? [input.prop1Owner] : [] };
    if (input.prop1Owner) for (const p of players) pay(flows.prop1, p, input.prop1Owner, s.prop1Payment);
  }

  // Prop 2: most combined constructor points. Two-way tie → the third pays
  // each of them the tie amount. Three-way tie → nobody pays.
  let prop2: PropResult | null = null;
  if (input.prop2Points) {
    const pts = input.prop2Points;
    const max = Math.max(...players.map(p => pts[p] ?? 0));
    const top = players.filter(p => (pts[p] ?? 0) === max);
    prop2 = { winners: top.length === players.length ? [] : top, combined: { ...pts } };
    if (top.length === 1) {
      for (const p of players) pay(flows.prop2, p, top[0], s.prop2Payment);
    } else if (top.length === 2 && players.length === 3) {
      const third = players.find(p => !top.includes(p))!;
      for (const t of top) pay(flows.prop2, third, t, s.prop2TiePayment);
    }
  }

  const pairwise: Record<Id, Record<Id, number>> = {};
  const nets: Record<Id, number> = {};
  const netsByComponent = {} as Record<MoneyComponent, Record<Id, number>>;
  for (const c of MONEY_COMPONENTS) netsByComponent[c] = Object.fromEntries(players.map(p => [p, 0]));
  for (const a of players) {
    pairwise[a] = {};
    nets[a] = 0;
    for (const b of players) {
      if (a === b) continue;
      let bal = 0;
      for (const c of MONEY_COMPONENTS) {
        const comp = flows[c][b][a] - flows[c][a][b];
        bal += comp;
        netsByComponent[c][a] += comp;
      }
      pairwise[a][b] = bal;
      nets[a] += bal;
    }
  }
  return { players: [...players], flows, pairwise, nets, netsByComponent, prop1, prop2 };
}

/** Settlement banner (decision 7): the money leader and what each of the
 * other two owes them head-to-head. A negative amount means the leader owes. */
export function settlementSummary(ledger: Ledger): { leaderId: Id; debts: { playerId: Id; owesLeader: number }[] } | null {
  if (!ledger.players.length) return null;
  const leaderId = [...ledger.players].sort((a, b) => ledger.nets[b] - ledger.nets[a])[0];
  return {
    leaderId,
    debts: ledger.players.filter(p => p !== leaderId).map(p => ({ playerId: p, owesLeader: ledger.pairwise[leaderId][p] })),
  };
}

/** Prop inputs from entered constructor standings. Returns undefined fields
 * while no standings are entered, so the props show as "awaiting standings". */
export function propInputs(
  players: readonly Id[], standings: readonly ConstructorStanding[], ownership: readonly PlayerConstructor[],
): { prop1Owner?: Id | null; prop2Points?: Record<Id, number>; championId: Id | null } {
  if (!standings.length) return { championId: null };
  const champion = [...standings].sort((a, b) => a.position - b.position)[0];
  const owner = ownership.find(o => o.constructorId === champion.constructorId)?.playerId ?? null;
  const points: Record<Id, number> = {};
  for (const p of players) {
    points[p] = ownership
      .filter(o => o.playerId === p)
      .reduce((sum, o) => sum + (standings.find(s => s.constructorId === o.constructorId)?.points ?? 0), 0);
  }
  return { prop1Owner: owner, prop2Points: points, championId: champion.constructorId };
}
