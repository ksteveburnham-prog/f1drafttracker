import { useState } from "react";
import { bestValuePick } from "../rules";
import {
  Close, CountryFlag, DrsFlap, GridSlotOne, HelmetVisorDown, OvertakeArrows, Podium, RaceWinCoin, Speedometer,
  SprintPole, SprintWin, Stopwatch, StrollShield, TelemetryTrace, TimesTwo, ValueTag, WheelToWheel,
} from "../icons";
import { Form, TeamName } from "./bits";
import { C, FONT, anim, fmtDate, seatStyle, SectionTitle, smallLabel, tableShell, Modal } from "./kit";
import { useLeague } from "./league";
import { NextRaceCard, SprintBadge } from "./Shell";

const BONUS_META = {
  pole: { label: "Pole", Icon: GridSlotOne, color: "rgb(128,133,255)", bg: "rgba(64,71,255,.16)" },
  fastestLap: { label: "Fastest lap", Icon: Stopwatch, color: "rgb(196,150,255)", bg: "rgba(170,90,255,.16)" },
  topSpeed: { label: "Top speed", Icon: Speedometer, color: "rgb(240,130,128)", bg: "rgba(225,6,0,.14)" },
  mostPlacesGained: { label: "Most places gained", Icon: OvertakeArrows, color: "rgb(93,178,110)", bg: "rgba(39,152,62,.16)" },
  sprintWin: { label: "Sprint win", Icon: SprintWin, color: "rgb(234,136,64)", bg: "rgba(227,97,0,.16)" },
  sprintPole: { label: "Sprint pole", Icon: SprintPole, color: "rgb(130,205,105)", bg: "rgba(88,189,55,.16)" },
};

const chip = (bg, color) => ({
  display: "inline-flex", alignItems: "center", gap: 5, fontFamily: FONT.label, fontWeight: 700, fontSize: 10,
  letterSpacing: "0.03em", background: bg, color, padding: "3px 8px", borderRadius: 6, whiteSpace: "nowrap",
});

export function WinnerCell({ outcome }) {
  const { lk } = useLeague();
  if (!outcome.winnerId) {
    return <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: C.textMuted }}><WheelToWheel size={16} title="Dead heat: level on points and best finisher" />Dead heat</span>;
  }
  const w = lk.player.get(outcome.winnerId);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: seatStyle(w).text }}>
      {outcome.decidedByTiebreak && <WheelToWheel size={16} title="Level on points — decided by the best Sunday finisher" style={{ color: C.textMuted }} />}
      {w?.name}
    </span>
  );
}

export default function ScoreboardTab({ progress }) {
  const { data, derived, lk, spoiler, toggleSpoiler } = useLeague();
  const [breakdown, setBreakdown] = useState(null);
  const { season } = derived;
  const players = data.players;
  const colTemplate = `minmax(190px,1fr) repeat(${players.length},96px) 150px`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {breakdown && <BreakdownModal raceId={breakdown} onClose={() => setBreakdown(null)} />}
      <NextRaceCard />

      {spoiler && (
        <div style={{ display: "flex", alignItems: "center", gap: 16, background: "linear-gradient(100deg,rgb(23,10,0),rgb(21,21,29) 60%)", border: "1px solid rgba(227,97,0,.4)", borderRadius: 16, padding: "18px 24px", flexWrap: "wrap", animation: anim("up", 70) }}>
          <HelmetVisorDown size={32} style={{ color: C.orange }} />
          <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 14, color: C.orange, letterSpacing: "0.04em" }}>SPOILER SHIELD ACTIVE</span>
            <span style={{ fontSize: 13, color: C.textMuted }}>Scores, the ledger, form gauges and draft-order reasons are hidden. Toggle <b style={{ color: C.textSecondary }}>Show scores</b> in the header when you're ready.</span>
          </div>
          <button onClick={toggleSpoiler} style={{ background: C.red, border: "none", borderRadius: 20, padding: "11px 22px", color: "#fff", fontFamily: FONT.label, fontWeight: 700, fontSize: 11, letterSpacing: "0.07em", textTransform: "uppercase", cursor: "pointer" }}>Reveal scores</button>
        </div>
      )}

      <div className="standings-grid">
        {(spoiler ? [...season.standings].sort((a, b) => lk.player.get(a.playerId).seat - lk.player.get(b.playerId).seat) : season.standings).map((s, i) => {
          const p = lk.player.get(s.playerId);
          const leader = i === 0 && !spoiler && season.outcomes.length > 0;
          return (
            <div key={s.playerId} style={{ position: "relative", overflow: "hidden", background: leader ? "linear-gradient(120deg,rgba(225,6,0,.11),rgb(21,21,29) 60%)" : C.surface, border: `1px solid ${leader ? "rgba(225,6,0,.4)" : C.hairline}`, borderRadius: 16, padding: "20px 22px", display: "flex", alignItems: "center", gap: 16, animation: anim("up", 60 + i * 80) }}>
              <span style={{ fontFamily: FONT.display, fontWeight: 900, fontSize: 48, lineHeight: 1, color: leader ? "rgba(225,6,0,.35)" : C.hairline }}>{spoiler ? "–" : i + 1}</span>
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: FONT.display, fontWeight: 700, fontSize: 18, color: C.textPrimary, letterSpacing: "0.03em" }}>
                  <span style={{ width: 9, height: 9, borderRadius: "50%", background: seatStyle(p).color }} />{p?.name}
                </span>
                <span style={{ display: "flex", flexWrap: "wrap", gap: "3px 12px" }}>
                  {lk.owned(s.playerId).map(cid => <TeamName key={cid} constructorId={cid} />)}
                  {!lk.owned(s.playerId).length && <span style={{ fontSize: 12, color: C.textFaint }}>Constructors not drafted yet</span>}
                </span>
                <span style={{ ...smallLabel, fontSize: 9, color: C.textFaint }}>
                  {spoiler ? "Results hidden" : `${s.wins} race win${s.wins === 1 ? "" : "s"} · ${s.racesScored} round${s.racesScored === 1 ? "" : "s"} scored`}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 30, color: spoiler ? C.hairline : leader ? C.gold : C.textPrimary }}>
                  {spoiler ? "——" : Math.round(s.points * progress)}
                </span>
                <span style={{ ...smallLabel, fontSize: 9, color: C.textFaint }}>Season pts</span>
              </div>
            </div>
          );
        })}
      </div>

      {!spoiler && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, animation: anim("up", 140) }}>
          <SectionTitle right={<span className="hide-narrow"><span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: C.textFaint, fontStyle: "italic", whiteSpace: "nowrap" }}><TelemetryTrace size={14} /> Tap a completed race for the breakdown</span></span>}>Race by race</SectionTitle>
          {!season.outcomes.length && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, color: C.textFaint, fontSize: 13, padding: "6px 2px" }}>
              <Podium size={22} /> No races scored yet. The first results will appear here.
            </div>
          )}
          <div style={tableShell}>
            <div style={{ overflowX: "auto" }}>
              <div style={{ minWidth: 640 }}>
                <div style={{ display: "grid", gridTemplateColumns: colTemplate, padding: "12px 18px", background: C.surfaceRaised, ...smallLabel }}>
                  <span>Race</span>
                  {players.map(p => <span key={p.id} style={{ textAlign: "center", color: seatStyle(p).text }}>{p.name}</span>)}
                  <span style={{ textAlign: "center" }}>Winner</span>
                </div>
                {data.races.map((race, i) => {
                  const o = season.outcomeByRace.get(race.id);
                  const cancelled = race.status === "cancelled";
                  const top = o ? Math.max(...o.scores.map(s => s.total)) : null;
                  const marker = o?.winnerId ? seatStyle(lk.player.get(o.winnerId)).color : C.hairline;
                  return (
                    <div
                      key={race.id}
                      onClick={o ? () => setBreakdown(race.id) : undefined}
                      role={o ? "button" : undefined}
                      tabIndex={o ? 0 : undefined}
                      onKeyDown={o ? e => { if (e.key === "Enter") setBreakdown(race.id); } : undefined}
                      style={{ display: "grid", gridTemplateColumns: colTemplate, alignItems: "center", padding: "11px 18px", borderTop: `1px solid ${C.rowLine2}`, cursor: o ? "pointer" : "default", opacity: o ? 1 : 0.55, transition: "background .2s", animation: anim("up", 40 + Math.min(i, 12) * 25) }}
                      onMouseEnter={o ? e => (e.currentTarget.style.background = "rgba(255,255,255,.035)") : undefined}
                      onMouseLeave={o ? e => (e.currentTarget.style.background = "") : undefined}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 14, color: o ? C.textBody : C.textFaint, fontWeight: 600, minWidth: 0 }}>
                        <span style={{ width: 3, height: 22, borderRadius: 2, background: marker, flexShrink: 0 }} />
                        <span style={{ fontFamily: FONT.label, fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", color: C.textFaint, width: 24, flexShrink: 0 }}>R{race.round}</span>
                        <CountryFlag code={race.countryCode} size={12} title={race.name} />
                        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: cancelled ? "line-through" : "none" }}>{race.name}</span>
                        {race.hasSprint && <SprintBadge small />}
                        {o && <TelemetryTrace size={14} title="Open the points breakdown" style={{ color: C.textFaint, marginLeft: "auto", flexShrink: 0 }} />}
                      </span>
                      {players.map(p => {
                        const sc = o?.scores.find(s => s.playerId === p.id);
                        const isTop = o && sc && sc.total === top && p.id === o.winnerId;
                        return (
                          <span key={p.id} style={{ textAlign: "center", fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: isTop ? C.greenLight : o ? C.textSecondary : C.textFaint }}>
                            {o ? sc?.total ?? "—" : ""}
                          </span>
                        );
                      })}
                      <span style={{ textAlign: "center", fontSize: 12, fontWeight: 700, color: C.textFaint }}>
                        {o ? <WinnerCell outcome={o} /> : cancelled ? "Cancelled" : fmtDate(race.raceAt)}
                      </span>
                    </div>
                  );
                })}
                <div style={{ display: "grid", gridTemplateColumns: colTemplate, alignItems: "center", padding: "14px 18px", background: C.surfaceRaised, borderTop: `2px solid ${C.hairline}` }}>
                  <span style={smallLabel}>Season total</span>
                  {players.map(p => <span key={p.id} style={{ textAlign: "center", fontFamily: FONT.display, fontSize: 16, fontWeight: 800, color: C.gold }}>{season.totals.get(p.id) ?? 0}</span>)}
                  <span />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FinishChip({ d }) {
  if (!d.hasResult) return <span style={chip("rgb(38,38,43)", C.textFaint)}>No result</span>;
  if (d.rule === "stroll") {
    return (
      <span style={chip("rgba(29,114,47,.2)", "rgb(120,200,140)")} title="Stroll rule: flat 6 if he finishes, −3 if not; never boosted">
        <StrollShield size={13} />{d.status === "finished" ? `P${d.finishPosition} → ${d.finishScore}` : `${d.status.toUpperCase()} → ${d.finishScore}`}
      </span>
    );
  }
  const label = d.status === "finished" ? `P${d.finishPosition}` : `${d.status.toUpperCase()}${d.finishPosition ? ` (P${d.finishPosition})` : ""}`;
  return (
    <span style={chip(d.boosted ? "rgba(255,209,0,.12)" : "rgb(38,38,43)", d.boosted ? C.gold : C.textSecondary)}
      title={d.boosted ? `${d.basePoints} boosted to ${d.finishScore}` : undefined}>
      {d.boosted && <DrsFlap size={13} />}{label} → {d.finishScore}
    </span>
  );
}

export function BreakdownModal({ raceId, onClose }) {
  const { data, derived, lk } = useLeague();
  const settings = data.settings;
  const race = lk.race.get(raceId);
  const o = derived.season.outcomeByRace.get(raceId);
  if (!race || !o) return null;
  const best = bestValuePick(o, data.picks);
  return (
    <Modal onClose={onClose} label={`${race.name} points breakdown`}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, gap: 12 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ ...smallLabel, color: C.red }}>Points breakdown</span>
          <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: FONT.display, fontWeight: 700, fontSize: 19, color: C.textPrimary, letterSpacing: "0.03em" }}>
            <CountryFlag code={race.countryCode} size={16} title={race.name} />{race.name} — Round {race.round}
          </span>
        </div>
        <button onClick={onClose} aria-label="Close" style={{ background: "none", border: `1px solid ${C.borderStrong}`, color: C.textMuted, width: 34, height: 34, borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Close size={16} />
        </button>
      </div>

      {best && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", marginBottom: 16, background: "rgba(255,209,0,.08)", border: "1px solid rgba(255,209,0,.28)", borderRadius: 10, flexWrap: "wrap" }}>
          <ValueTag size={18} title="Best value pick" style={{ color: C.gold }} />
          <span style={{ fontSize: 13, color: C.textSecondary }}>
            <b style={{ color: C.gold }}>Best value pick:</b> {lk.driver.get(best.driverId)?.name} — pick #{best.pickNo} by {lk.player.get(best.playerId)?.name}, finished as the #{best.scoreRank} scorer
          </span>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {o.scores.map((s, oi) => {
          const p = lk.player.get(s.playerId);
          return (
            <div key={s.playerId} style={{ background: C.surfaceRaised, border: `1px solid ${C.hairline}`, borderRadius: 14, padding: 16, animation: anim("up", oi * 80) }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: FONT.display, fontWeight: 700, fontSize: 15, color: C.textPrimary }}>
                  <span style={{ width: 9, height: 9, borderRadius: "50%", background: seatStyle(p).color }} />{p?.name}
                  {s.playerId === o.winnerId && <RaceWinCoin size={18} title="Race winner" style={{ color: C.gold }} />}
                </span>
                {s.activeConstructorId && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: C.gold }}>
                    <DrsFlap size={15} title="Active constructor" />{lk.team.get(s.activeConstructorId)?.name} active
                  </span>
                )}
                <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 20, color: C.red }}>{s.total} pts</span>
              </div>
              {!s.drivers.length ? (
                <div style={{ color: C.textFaint, fontSize: 13, fontStyle: "italic" }}>No picks for this race — scores 0</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {s.drivers.map((d, ri) => {
                    const drafted = lk.driver.get(d.draftedDriverId);
                    const scorer = lk.driver.get(d.scoringDriverId);
                    const isBest = best?.driverId === d.draftedDriverId;
                    return (
                      <div key={d.draftedDriverId} style={{ background: C.surface, border: `1px solid ${isBest ? C.gold : d.boosted ? "rgba(255,209,0,.28)" : C.rowLine2}`, borderRadius: 10, padding: "9px 12px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", animation: anim("up", 50 + ri * 35) }}>
                        <div style={{ flex: 1, minWidth: 160, display: "flex", flexDirection: "column", gap: 3 }}>
                          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: C.textBody }}>
                            {scorer?.name}
                            {d.substituted && <span style={{ fontSize: 11, color: C.textFaint, fontWeight: 400 }}>for {drafted?.name}</span>}
                            {isBest && <ValueTag size={14} title="Best value pick" style={{ color: C.gold }} />}
                            {d.multiplier > 1 && <TimesTwo size={17} title="Yuki is subbing: score doubled" style={{ color: C.gold }} />}
                          </span>
                          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: C.textFaint }}>
                            <Form constructorId={d.constructorId} size={15} />{lk.team.get(d.constructorId)?.name ?? "No seat"}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                          <FinishChip d={d} />
                          {d.bonuses.map(b => {
                            const m = BONUS_META[b.kind];
                            return <span key={b.kind} style={chip(m.bg, m.color)} title={m.label}><m.Icon size={13} />+{b.points}</span>;
                          })}
                          {d.multiplier > 1 && <span style={chip("rgba(255,209,0,.12)", C.gold)}>×{d.multiplier}</span>}
                        </div>
                        <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 15, color: d.total < 0 ? C.redLight : C.textPrimary, minWidth: 40, textAlign: "right" }}>{d.total}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "rgba(255,209,0,.07)", border: "1px solid rgba(255,209,0,.25)", borderRadius: 12, gap: 12, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: C.textSecondary }}>
            <RaceWinCoin size={18} style={{ color: C.gold }} />
            {o.winnerId
              ? <>{lk.player.get(o.winnerId)?.name} wins the race{o.decidedByTiebreak ? " on the best-finisher tiebreak" : ""}</>
              : <>Dead heat — nobody collects</>}
          </span>
          {o.winnerId && <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 15, color: C.gold }}>${settings.raceWinPayment} from each</span>}
        </div>
      </div>
    </Modal>
  );
}
