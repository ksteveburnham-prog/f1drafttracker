import { useEffect, useMemo, useState } from "react";
import {
  computeDraftOrder, declarationOptions, draftBoardStatus, draftPool, effectiveConstructor, isDraftLocked, picksOnTheClock, snakeOrder, startBlockedReason, usesLeft,
  DRIVER_DRAFT_ROUNDS,
} from "../rules";
import { Check, Boost, Padlock, PoleSlot, SteeringWheel } from "../icons";
import { announce, fixDraftOrder, makePicks, startDraft, undoPick } from "../lib/actions";
import { DriverMarks, RacePicker, TeamName } from "./bits";
import {
  Button, C, FONT, PlayerChip, SectionTitle, TeamDot, Tip, Toast, anim, card, fmtDuration, fmtUtc, inputStyle, seatStyle,
  tableHead, tableShell, useAction, usePersistedState, useTick, useToast,
} from "./kit";
import { confirmActingFor, nextRace, orderReasonText, useLeague } from "./league";

export default function DraftTab() {
  const { data, derived, lk, me, spoiler } = useLeague();
  const now = useTick(15000);
  const [toast, setToast] = useToast();
  const [busy, run] = useAction(setToast);
  const upcoming = nextRace(data.races);
  const [storedRace, setSelRace] = usePersistedState("f1app27.draftRace", "");
  const selRace = data.races.some(r => r.id === storedRace) ? storedRace : upcoming?.id ?? data.races[0]?.id;
  // Pin the default so finishing a race doesn't jump the page to the next one.
  useEffect(() => { if (selRace && selRace !== storedRace) setSelRace(selRace); }, [selRace, storedRace, setSelRace]);
  const race = lk.race.get(selRace);
  const [choices, setChoices] = useState(["", ""]); // the second is for back-to-back picks

  const playerIds = data.players.map(p => p.id);
  const setupDone = data.ownership.length === 6 && data.karting.length === 3 && data.kartingChoice;
  const status = race ? draftBoardStatus(race.id, playerIds, data.declarations) : { open: false, waitingFor: [] };
  const locked = race ? isDraftLocked(race, now) : false;
  const started = !!race?.draftStartedAt;
  const commissioner = data.players.find(p => p.isCommissioner);
  const racePicks = useMemo(() => data.picks.filter(p => p.raceId === selRace).sort((a, b) => a.pickNo - b.pickNo), [data.picks, selRace]);
  const stored = data.draftOrders.get(selRace);
  const provisional = race && !stored ? computeDraftOrder(race, data.races, derived.season.outcomeByRace, data.karting, data.kartingChoice) : null;
  const order = stored ?? provisional;
  const slots = order ? snakeOrder(order.order, DRIVER_DRAFT_ROUNDS) : [];
  const clock = picksOnTheClock(slots, n => racePicks.some(p => p.pickNo === n));
  const openPick = clock[0]?.pickNo;
  useEffect(() => setChoices(["", ""]), [openPick, selRace]); // a choice never carries over to the next turn
  const pool = race ? draftPool(race.id, data.drivers, data.overrides, data.picks) : [];
  const active = pid => data.declarations.find(d => d.raceId === selRace && d.playerId === pid)?.constructorId ?? null;
  const visibleRaces = data.races.filter(r => r.status !== "cancelled");

  const doStart = () => {
    if (!window.confirm(`Start the ${race.name} draft? All three players can then announce.`)) return;
    run(() => startDraft(race.id), `The ${race.name} draft has started.`);
  };

  const doAnnounce = (player, constructorId) => {
    if (!confirmActingFor(me, player, "announcing")) return;
    run(() => announce(data, derived, race.id, player.id, constructorId), `${player.name} announced ${lk.team.get(constructorId)?.name} for ${race.name}.`);
  };

  const doPick = () => {
    const player = lk.player.get(clock[0].playerId);
    const picks = clock.map((s, i) => ({ pickNo: s.pickNo, driverId: choices[i] })).filter(p => p.driverId);
    if (!choices[0] || !confirmActingFor(me, player)) return;
    run(async () => {
      if (!stored) await fixDraftOrder(data, derived, race.id);
      await makePicks(race.id, player.id, picks);
      setChoices(["", ""]);
    }, `${player.name} takes ${picks.map(p => `${lk.driver.get(p.driverId)?.name} (pick ${p.pickNo})`).join(" and ")}.`);
  };

  const doUndo = () => {
    const last = racePicks[racePicks.length - 1];
    if (!last || !window.confirm(`Undo pick ${last.pickNo} (${lk.driver.get(last.driverId)?.name})?`)) return;
    run(() => undoPick(race.id, last.pickNo), `Pick ${last.pickNo} undone.`);
  };

  if (!race) return <div style={{ color: C.textFaint }}>No races in the calendar.</div>;
  const firstName = order ? lk.player.get(order.order[0])?.name : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <RacePicker races={visibleRaces} value={selRace} onChange={id => { setSelRace(id); }} label="Select race week" />
      <Toast toast={toast} />

      {!setupDone && (
        <div style={{ ...card, display: "flex", alignItems: "center", gap: 12, borderColor: "rgba(255,209,0,.3)" }}>
          <Padlock size={22} style={{ color: C.gold }} />
          <span style={{ fontSize: 13, color: C.textSecondary }}>Season setup isn't finished: the karting qualifier and the constructor draft need to be recorded before the weekly draft.</span>
        </div>
      )}

      {setupDone && !started && race.status === "scheduled" && (
        <StartCard race={race} commissioner={commissioner} mine={me === commissioner?.id} blocked={startBlockedReason(race, data.races, now)} busy={busy} onStart={doStart} />
      )}

      {/* Active constructor announcements */}
      <div style={{ ...card, display: "flex", flexDirection: "column", gap: 14, animation: anim("up", 60) }}>
        <SectionTitle right={<span style={{ fontSize: 12, color: C.textFaint }}>{status.open ? "All announced" : !started ? "Not started" : `Waiting for ${status.waitingFor.map(id => lk.player.get(id)?.name).join(", ")}`}</span>}>
          Active constructors — {race.name}
        </SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {data.players.map(p => {
            const declared = active(p.id);
            const owned = lk.owned(p.id);
            const opts = declarationOptions(p.id, race.id, owned, data.declarations, data.races);
            const left = usesLeft(p.id, owned, data.declarations, data.races);
            const canAnnounce = started && !declared && !status.open && (!locked || race.draftUnlocked) && owned.length === 2;
            return (
              <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "10px 12px", background: seatStyle(p).row, borderLeft: `3px solid ${seatStyle(p).color}`, borderRadius: 8 }}>
                <PlayerChip player={p} style={{ minWidth: 86, textAlign: "center" }} />
                <span style={{ minWidth: 170, display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13 }}>
                  {declared
                    ? <><Check size={15} style={{ color: C.greenLight }} /><Boost size={15} style={{ color: C.gold }} title="Active constructor" /><b style={{ color: C.textPrimary }}>{lk.team.get(declared)?.name}</b></>
                    : <span style={{ color: C.orangeLight }}>Not announced yet</span>}
                </span>
                <span style={{ fontSize: 12, color: C.textFaint, flex: 1, minWidth: 160 }}>
                  {left.map(l => `${lk.team.get(l.constructorId)?.name} ${l.left} left`).join(" · ") || "No constructors yet"}
                </span>
                {canAnnounce && (
                  <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {opts.map(o => {
                      const team = lk.team.get(o.constructorId);
                      return (
                        <Button key={o.constructorId} kind="small" disabled={!o.allowed || busy} onClick={() => doAnnounce(p, o.constructorId)}
                          title={o.allowed ? `Announce ${team?.name} as active` : `${team?.name} has used all its races`}>
                          <TeamDot color={team?.color} />{team?.name}
                        </Button>
                      );
                    })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <Tip>{commissioner?.name ?? "The commissioner"} starts each draft. Each player then announces before the board opens and everyone sees it. Each constructor can be active for {Math.ceil(data.races.filter(r => r.status !== "cancelled").length / 2)} races; once one is used up the other is the only option, but it still has to be announced. Announcements freeze when the board opens.</Tip>
      </div>

      {/* Draft board */}
      {!status.open ? (
        <div style={{ ...card, display: "flex", alignItems: "center", gap: 14, animation: anim("up", 100) }}>
          <Padlock size={26} style={{ color: C.textMuted }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 15, color: C.textPrimary }}>DRAFT BOARD CLOSED</span>
            <span style={{ fontSize: 13, color: C.textMuted }}>{!started && `${commissioner?.name ?? "The commissioner"} has to start the draft first. `}It opens when {status.waitingFor.map(id => lk.player.get(id)?.name).join(" and ")} {status.waitingFor.length === 1 ? "announces" : "announce"} an active constructor. The app never picks for anyone.</span>
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, animation: anim("up", 80) }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: FONT.display, fontWeight: 700, fontSize: 19, color: C.textPrimary, letterSpacing: "0.03em" }}>
                <SteeringWheel size={24} style={{ color: C.red }} /> DRAFT BOARD — {race.name}
              </span>
              {order && (
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: C.textMuted }}>
                  <PoleSlot size={17} title="Picks first" style={{ color: C.textSecondary }} />
                  {orderReasonText(order.reason, firstName, spoiler)}{!stored && <span style={{ color: C.textFaint }}> (fixed at the first pick)</span>}
                </span>
              )}
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontFamily: FONT.label, fontWeight: 700, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: locked ? C.redLight : racePicks.length === 21 ? C.greenLight : C.textMuted, background: locked ? "rgba(225,6,0,.1)" : "rgba(255,255,255,.04)", border: `1px solid ${locked ? "rgba(225,6,0,.35)" : C.hairline}`, padding: "8px 12px", borderRadius: 8 }}>
              {locked && <Padlock size={14} />}{racePicks.length}/21 picks · {locked ? `locked ${fmtUtc(race.draftLockAt)}` : `locks in ${fmtDuration(Date.parse(race.draftLockAt) - now)}`}
            </span>
          </div>

          {locked && racePicks.length < 21 && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: C.redLight }}>
              <Padlock size={16} /> The draft locked with {21 - racePicks.length} pick{21 - racePicks.length === 1 ? "" : "s"} missing; those score 0.
            </div>
          )}

          <div style={{ ...tableShell, animation: anim("up", 120) }}>
            <div style={{ overflowX: "auto" }}>
              <div style={{ minWidth: 680 }}>
                <div style={{ display: "grid", gridTemplateColumns: "48px 44px 110px 1fr 200px", ...tableHead }}>
                  <span>Pick</span><span>Rnd</span><span>Player</span><span>Driver</span><span>Constructor</span>
                </div>
                {slots.map(({ pickNo, round, playerId }, i) => {
                  const player = lk.player.get(playerId);
                  const ident = seatStyle(player);
                  const saved = racePicks.find(p => p.pickNo === pickNo);
                  const turn = locked ? -1 : clock.findIndex(s => s.pickNo === pickNo); // 0, or 1 for a back-to-back pick
                  const isNext = turn >= 0;
                  const shownId = saved?.driverId ?? (isNext ? choices[turn] : "");
                  const drv = lk.driver.get(shownId);
                  const team = drv ? effectiveConstructor(drv, race.id, data.overrides, lk.driver) : null;
                  const boosted = !!team && team === active(playerId) && drv?.scoringRule !== "stroll";
                  return (
                    <div key={pickNo} style={{ display: "grid", gridTemplateColumns: "48px 44px 110px 1fr 200px", alignItems: "center", padding: "8px 20px", gap: 8, background: isNext ? "rgba(255,255,255,.05)" : ident.row, borderTop: `1px solid ${C.rowLine}`, borderLeft: `3px solid ${ident.color}`, animation: anim("up", 10 + Math.min(i, 10) * 18) }}>
                      <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 13, color: isNext ? C.textPrimary : C.textFaint }}>{pickNo}</span>
                      <span style={{ fontSize: 12, color: C.textMuted }}>{round}</span>
                      <PlayerChip player={player} style={{ justifySelf: "start" }} />
                      <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        {saved ? (
                          <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 14, color: C.greenLight, fontWeight: 600 }}>
                            <Check size={14} />{drv?.name}<DriverMarks driverId={saved.driverId} raceId={race.id} boosted={boosted} />
                          </span>
                        ) : isNext ? (
                          <>
                            <select value={choices[turn]} onChange={e => setChoices(c => c.map((v, j) => (j === turn ? e.target.value : v)))} aria-label={`Pick ${pickNo} for ${player?.name}`}
                              style={{ ...inputStyle, width: "100%", maxWidth: 240, borderColor: choices[turn] ? "rgba(225,6,0,.45)" : C.borderStrong, cursor: "pointer" }}>
                              <option value="">— {player?.name} to pick{turn === 1 ? " (optional now)" : ""} —</option>
                              {pool.filter(d => d.id !== choices[1 - turn] || clock.length < 2).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                            </select>
                            {turn === clock.length - 1 && <Button kind="primary" disabled={!choices[0] || busy} onClick={doPick} style={{ padding: "8px 14px", whiteSpace: "nowrap" }}>{clock.length < 2 ? "Lock in" : choices[1] ? "Lock in both" : `Lock in ${clock[0].pickNo}`}</Button>}
                            {drv && <DriverMarks driverId={drv.id} raceId={race.id} boosted={boosted} />}
                          </>
                        ) : (
                          <span style={{ color: C.textFaint, fontSize: 13 }}>{locked ? "Missed — scores 0" : "—"}</span>
                        )}
                      </span>
                      <span>{team ? <TeamName constructorId={team} /> : null}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <Button kind="ghost" disabled={!racePicks.length || locked || busy} onClick={doUndo}>Undo last pick</Button>
            <span style={{ display: "flex", alignItems: "center", gap: 16, marginLeft: "auto", fontSize: 12, color: C.textFaint, flexWrap: "wrap" }}>
              {data.players.map(p => <span key={p.id} style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: seatStyle(p).color }} />{p.name}</span>)}
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Boost size={15} style={{ color: C.gold }} /> car from the picker's active constructor (+{data.settings.boostPct}%)</span>
            </span>
          </div>
          <Tip>Picks go in snake order (1-2-3, 3-2-1…). With back-to-back picks you can make both at once, or just the first. Anyone can enter a pick, but entering one for someone else asks first. Any driver can be drafted, including your opponents' constructors' drivers.</Tip>
        </>
      )}
    </div>
  );
}

/** Everyone sees the button; it only works for the commissioner. */
function StartCard({ race, commissioner, mine, blocked, busy, onStart }) {
  const name = commissioner?.name ?? "the commissioner";
  return (
    <div style={{ ...card, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", animation: anim("up", 40) }}>
      <SteeringWheel size={26} style={{ color: C.red }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, minWidth: 200 }}>
        <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 15, color: C.textPrimary }}>DRAFT NOT STARTED</span>
        <span style={{ fontSize: 13, color: C.textMuted }}>
          {blocked ?? (mine ? `You're the commissioner. Start the ${race.name} draft to open announcements.` : `Only ${name} can start the ${race.name} draft.`)}
        </span>
      </div>
      <Button kind="primary" disabled={!mine || !!blocked || busy} onClick={onStart} title={mine ? undefined : `Only ${name} can start the draft`}>Start draft</Button>
    </div>
  );
}
