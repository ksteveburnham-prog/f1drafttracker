import { createContext, useContext, useMemo } from "react";

const LeagueContext = createContext(null);

/** Shared league state for every screen: data, derived scores, who "I am",
 * the spoiler shield, and quick lookups. */
export function LeagueProvider({ value, children }) {
  const lookups = useMemo(() => {
    const d = value.data;
    return {
      player: new Map(d.players.map(p => [p.id, p])),
      driver: new Map(d.drivers.map(x => [x.id, x])),
      team: new Map(d.constructors.map(c => [c.id, c])),
      race: new Map(d.races.map(r => [r.id, r])),
      ownerOf: new Map(d.ownership.map(o => [o.constructorId, o.playerId])),
      owned: playerId => d.ownership.filter(o => o.playerId === playerId).sort((a, b) => a.pickNo - b.pickNo).map(o => o.constructorId),
    };
  }, [value.data]);
  return <LeagueContext.Provider value={{ ...value, lk: lookups }}>{children}</LeagueContext.Provider>;
}

export function useLeague() {
  const ctx = useContext(LeagueContext);
  if (!ctx) throw new Error("useLeague outside LeagueProvider");
  return ctx;
}

/** The next race that hasn't been completed or cancelled. */
export function nextRace(races) {
  return races.find(r => r.status === "scheduled") ?? null;
}

/** "You're picking for Trevor — continue?" when acting for someone else. */
export function confirmActingFor(me, player, verb = "picking") {
  if (!player || me === player.id) return true;
  return window.confirm(`You're ${verb} for ${player.name} — continue?`);
}

/** "Christine picks first: lowest score at Miami" (the reason is hidden by the spoiler shield). */
export function orderReasonText(reason, firstName, spoiler) {
  if (!reason) return "";
  if (reason.kind === "karting") return `${firstName} picks first: karting qualifier`;
  if (spoiler) return `${firstName} picks first`;
  const at = reason.raceName;
  if (reason.kind === "lowest") return `${firstName} picks first: lowest score at ${at}`;
  if (reason.kind === "lowest-tiebreak-finisher") return `${firstName} picks first: tied lowest at ${at}, drafted the lowest finisher`;
  return `${firstName} picks first: tied lowest at ${at}, slower in karting`;
}
