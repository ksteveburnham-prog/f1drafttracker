import { useEffect, useState } from "react";
import { CONSTRUCTOR_DRAFT_ROUNDS, kartingOrders, snakeOrder, usesLeft } from "../rules";
import { Check, CombinedBars, ConstructorsCup, FormGauge, GarageDoor, PoleSlot } from "../icons";
import { clearStandings, pickConstructor, saveKarting, saveStandings, undoConstructorPick } from "../lib/actions";
import {
  Button, C, FONT, PlayerChip, SectionTitle, TeamDot, Tip, Toast, anim, card, inputStyle, seatStyle, smallLabel, tableHead,
  tableShell, useAction, useToast,
} from "./kit";
import { confirmActingFor, useLeague } from "./league";

export default function ConstructorsTab() {
  const { data } = useLeague();
  const [toast, setToast] = useToast();
  const [busy, run] = useAction(setToast);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <Toast toast={toast} />
      <div className="two-col">
        <KartingCard run={run} busy={busy} setToast={setToast} />
        <ConstructorDraftCard run={run} busy={busy} />
      </div>
      <Garage />
      <StandingsCard run={run} busy={busy} />
      {!data.constructors.length && <span style={{ color: C.textFaint }}>No constructors seeded.</span>}
    </div>
  );
}

function KartingCard({ run, busy, setToast }) {
  const { data, lk } = useLeague();
  const locked = data.ownership.length > 0;
  const initial = () => {
    const byRank = [1, 2, 3].map(r => data.karting.find(k => k.rank === r)?.playerId ?? "");
    return { byRank, choice: data.kartingChoice ?? "constructor" };
  };
  const [state, setState] = useState(initial);
  useEffect(() => { setState(initial()); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [data.karting, data.kartingChoice]);
  const complete = new Set(state.byRank.filter(Boolean)).size === 3;
  const orders = complete ? kartingOrders(state.byRank.map((playerId, i) => ({ playerId, rank: i + 1 })), state.choice) : null;
  const names = ids => ids.map(id => lk.player.get(id)?.name).join(" → ");

  const save = () => {
    if (!complete) { setToast("Pick a different player for each place.", "error"); return; }
    run(() => saveKarting(Object.fromEntries(state.byRank.map((id, i) => [id, i + 1])), state.choice), "Karting result saved.");
  };

  return (
    <div style={{ ...card, display: "flex", flexDirection: "column", gap: 14, animation: anim("up", 0) }}>
      <SectionTitle>Karting qualifier</SectionTitle>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {["Fastest", "Second", "Third"].map((label, i) => (
          <label key={label} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: C.textMuted }}>
            <span style={{ width: 70 }}>{label}</span>
            <select disabled={locked} value={state.byRank[i]} onChange={e => setState(s => ({ ...s, byRank: s.byRank.map((v, j) => (j === i ? e.target.value : v)) }))} style={{ ...inputStyle, flex: 1 }}>
              <option value="">— choose —</option>
              {data.players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: C.textSecondary }}>
        <span style={smallLabel}>The fastest player takes</span>
        {[["constructor", "the first constructor pick (and picks last in Race 1)"], ["race1", "the Race 1 first pick (and picks last for constructors)"]]
          .filter(([v]) => !locked || state.choice === v)
          .map(([v, l]) => locked ? (
            <span key={v} style={{ display: "flex", alignItems: "center", gap: 8 }}><Check size={14} style={{ color: C.greenLight }} />{l}</span>
          ) : (
            <label key={v} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="radio" name="karting-choice" checked={state.choice === v} onChange={() => setState(s => ({ ...s, choice: v }))} style={{ accentColor: C.red }} />{l}
            </label>
          ))}
      </div>
      {orders && (
        <div style={{ fontSize: 12, color: C.textMuted, display: "flex", flexDirection: "column", gap: 3 }}>
          <span><b style={{ color: C.textSecondary }}>Constructor draft:</b> {names(orders.constructorOrder)} (then reversed)</span>
          <span><b style={{ color: C.textSecondary }}>Race 1 driver draft:</b> {names(orders.race1Order)}</span>
        </div>
      )}
      {locked
        ? <Tip>the karting result is locked because the constructor draft has started. Undo every constructor pick to change it.</Tip>
        : <Button kind="primary" disabled={busy || !complete} onClick={save} style={{ alignSelf: "flex-start" }}>Save karting result</Button>}
    </div>
  );
}

function ConstructorDraftCard({ run, busy }) {
  const { data, lk, me } = useLeague();
  const [choice, setChoice] = useState("");
  const orders = data.kartingChoice && data.karting.length === 3 ? kartingOrders(data.karting, data.kartingChoice) : null;
  const slots = orders ? snakeOrder(orders.constructorOrder, CONSTRUCTOR_DRAFT_ROUNDS) : [];
  const byPick = new Map(data.ownership.map(o => [o.pickNo, o]));
  const next = slots.find(s => !byPick.has(s.pickNo));
  const available = data.constructors.filter(c => !lk.ownerOf.has(c.id));

  const doPick = () => {
    const player = lk.player.get(next.playerId);
    if (!choice || !confirmActingFor(me, player)) return;
    run(async () => { await pickConstructor(player.id, choice, next.pickNo); setChoice(""); }, `${player.name} takes ${lk.team.get(choice)?.name}.`);
  };
  const undo = () => {
    const last = [...data.ownership].sort((a, b) => b.pickNo - a.pickNo)[0];
    if (last && window.confirm(`Undo constructor pick ${last.pickNo} (${lk.team.get(last.constructorId)?.name})?`)) run(() => undoConstructorPick(last.pickNo), "Pick undone.");
  };

  return (
    <div style={{ ...card, display: "flex", flexDirection: "column", gap: 12, animation: anim("up", 60) }}>
      <SectionTitle>Constructor draft</SectionTitle>
      {!orders ? (
        <span style={{ fontSize: 13, color: C.textFaint }}>Save the karting result first.</span>
      ) : (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {slots.map(s => {
              const p = lk.player.get(s.playerId);
              const owned = byPick.get(s.pickNo);
              const team = owned ? lk.team.get(owned.constructorId) : null;
              const isNext = next?.pickNo === s.pickNo;
              return (
                <div key={s.pickNo} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 8, background: isNext ? "rgba(255,255,255,.05)" : seatStyle(p).row, borderLeft: `3px solid ${seatStyle(p).color}` }}>
                  <span style={{ fontFamily: FONT.display, fontSize: 12, color: C.textFaint, width: 16 }}>{s.pickNo}</span>
                  <PlayerChip player={p} style={{ width: 84, textAlign: "center" }} />
                  {team ? (
                    <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: C.greenLight, fontWeight: 600 }}><Check size={14} /><TeamDot color={team.color} />{team.name}</span>
                  ) : isNext ? (
                    <span style={{ display: "flex", gap: 8, flex: 1, flexWrap: "wrap" }}>
                      <select value={choice} onChange={e => setChoice(e.target.value)} aria-label={`Constructor pick ${s.pickNo}`} style={{ ...inputStyle, flex: 1, minWidth: 140 }}>
                        <option value="">— {p?.name} to pick —</option>
                        {available.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                      <Button kind="primary" disabled={!choice || busy} onClick={doPick} style={{ padding: "8px 14px" }}>Lock in</Button>
                    </span>
                  ) : <span style={{ color: C.textFaint, fontSize: 13 }}>—</span>}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: C.textMuted }}>
              <PoleSlot size={15} /> {lk.player.get(orders.constructorOrder[0])?.name} picks first
            </span>
            <Button kind="small" disabled={!data.ownership.length || busy} onClick={undo} style={{ marginLeft: "auto" }}>Undo last pick</Button>
          </div>
          <Tip>two rounds, snake order. Ownership is exclusive and there are no swaps during the season.</Tip>
        </>
      )}
    </div>
  );
}

function Garage() {
  const { data, derived, lk, spoiler } = useLeague();
  const standing = new Map(data.standings.map(s => [s.constructorId, s]));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <SectionTitle right={<span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: C.textFaint }}><GarageDoor size={15} /> form = average finish over the last 3 Grands Prix</span>}>Garage</SectionTitle>
      <div className="garage-grid">
        {[...data.constructors].sort((a, b) => (lk.ownerOf.has(b.id) ? 1 : 0) - (lk.ownerOf.has(a.id) ? 1 : 0) || a.name.localeCompare(b.name)).map((c, i) => {
          const ownerId = lk.ownerOf.get(c.id);
          const owner = lk.player.get(ownerId);
          const f = derived.forms.get(c.id);
          const st = standing.get(c.id);
          const uses = ownerId ? usesLeft(ownerId, [c.id], data.declarations, data.races)[0] : null;
          const drivers = data.drivers.filter(d => d.constructorId === c.id);
          return (
            <div key={c.id} style={{ ...card, padding: 0, overflow: "hidden", animation: anim("up", 40 + i * 25) }}>
              <div style={{ height: 4, background: c.color }} />
              <div style={{ padding: "14px 16px", display: "flex", gap: 12, alignItems: "center" }}>
                <FormGauge size={44} level={spoiler ? 0 : f?.level ?? 0} color={c.color} trend={spoiler ? null : f?.trend} dnf={!spoiler && f?.dnfLastRace}
                  title={spoiler ? "Hidden by the spoiler shield" : `${f?.tooltip}${f?.dnfLastRace ? " · Up in smoke last time" : ""}`} style={{ color: C.textMuted }} />
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 14, color: C.textPrimary }}>{c.name}</span>
                  <span style={{ fontSize: 12, color: C.textMuted }}>{spoiler ? "Form hidden" : f?.average != null ? `${f.tooltip} · avg P${f.average.toFixed(1)}` : f?.tooltip}</span>
                  <span style={{ fontSize: 11, color: C.textFaint }}>{drivers.map(d => d.name.split(" ").slice(-1)[0]).join(" · ")}</span>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderTop: `1px solid ${C.rowLine}`, fontSize: 12, color: C.textMuted, flexWrap: "wrap" }}>
                {owner ? <PlayerChip player={owner} /> : <span style={{ ...smallLabel, color: C.textFaint }}>Unowned</span>}
                {uses && <span>{uses.left} active races left</span>}
                {st && !spoiler && <span style={{ marginLeft: "auto", fontFamily: FONT.display, fontSize: 11, color: C.textSecondary }}>P{st.position} · {st.points} pts</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StandingsCard({ run, busy }) {
  const { data, derived, lk, spoiler } = useLeague();
  const init = () => Object.fromEntries(data.constructors.map(c => {
    const s = data.standings.find(x => x.constructorId === c.id);
    return [c.id, { position: s?.position ?? "", points: s?.points ?? "" }];
  }));
  const [rows, setRows] = useState(init);
  const [isFinal, setFinal] = useState(data.standings.some(s => s.isFinal));
  useEffect(() => { setRows(init()); setFinal(data.standings.some(s => s.isFinal)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [data.standings, data.constructors]);
  const props = derived.props;

  const save = () => {
    const list = Object.entries(rows).filter(([, v]) => v.position !== "").map(([constructorId, v]) => ({ constructorId, position: Number(v.position), points: Number(v.points || 0), isFinal }));
    const positions = list.map(r => r.position);
    if (new Set(positions).size !== positions.length) { run(async () => { throw new Error("Each championship position can only be used once."); }); return; }
    run(() => saveStandings(list), "Constructor standings saved.");
  };

  if (spoiler) {
    return <div style={{ ...card, color: C.textFaint, fontSize: 13 }}>Constructor standings and props are hidden by the spoiler shield.</div>;
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <SectionTitle>Constructors' Championship — for the props</SectionTitle>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ ...card, flex: 1, minWidth: 260, display: "flex", alignItems: "center", gap: 12, padding: "14px 16px" }}>
          <ConstructorsCup size={28} style={{ color: C.gold }} />
          <span style={{ fontSize: 13, color: C.textSecondary }}>
            <b style={{ color: C.textPrimary }}>Prop 1</b> — {props.championId
              ? <>{lk.team.get(props.championId)?.name} lead{data.standings.some(s => s.isFinal) ? "s (final)" : "s"}: {props.prop1Owner ? <b style={{ color: seatStyle(lk.player.get(props.prop1Owner)).text }}>{lk.player.get(props.prop1Owner)?.name}</b> : "nobody owns them"} would collect ${data.settings.prop1Payment} from each other player.</>
              : "awaiting standings."}
          </span>
        </div>
        <div style={{ ...card, flex: 1, minWidth: 260, display: "flex", alignItems: "center", gap: 12, padding: "14px 16px" }}>
          <CombinedBars size={28} style={{ color: C.gold }} />
          <span style={{ fontSize: 13, color: C.textSecondary }}>
            <b style={{ color: C.textPrimary }}>Prop 2</b> — {props.prop2Points
              ? data.players.map(p => `${p.name} ${props.prop2Points[p.id] ?? 0}`).join(" · ")
              : "awaiting standings."}
          </span>
        </div>
      </div>
      <div style={tableShell}>
        <div style={{ overflowX: "auto" }}>
          <div style={{ minWidth: 460 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 110px 80px 90px", gap: 8, ...tableHead }}>
              <span>Constructor</span><span>Owner</span><span>Position</span><span>Points</span>
            </div>
            {data.constructors.map(c => (
              <div key={c.id} style={{ display: "grid", gridTemplateColumns: "1fr 110px 80px 90px", gap: 8, alignItems: "center", padding: "6px 20px", borderTop: `1px solid ${C.rowLine}` }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: C.textBody }}><TeamDot color={c.color} />{c.name}</span>
                <span>{lk.ownerOf.get(c.id) ? <PlayerChip player={lk.player.get(lk.ownerOf.get(c.id))} /> : <span style={{ fontSize: 12, color: C.textFaint }}>—</span>}</span>
                <input type="number" min="1" max="11" value={rows[c.id]?.position ?? ""} aria-label={`${c.name} position`} onChange={e => setRows(r => ({ ...r, [c.id]: { ...r[c.id], position: e.target.value } }))} style={{ ...inputStyle, width: 64, textAlign: "center" }} />
                <input type="number" min="0" step="0.5" value={rows[c.id]?.points ?? ""} aria-label={`${c.name} points`} onChange={e => setRows(r => ({ ...r, [c.id]: { ...r[c.id], points: e.target.value } }))} style={{ ...inputStyle, width: 76, textAlign: "center" }} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <Button kind="primary" disabled={busy} onClick={save}>Save standings</Button>
        <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: C.textMuted }}>
          <input type="checkbox" checked={isFinal} onChange={e => setFinal(e.target.checked)} style={{ accentColor: C.red }} /> Final standings (after Abu Dhabi)
        </label>
        <Button kind="small" disabled={busy || !data.standings.length} onClick={() => window.confirm("Clear all entered standings?") && run(() => clearStandings(), "Standings cleared.")}>Clear</Button>
      </div>
      <Tip>enter running totals any time to see the props on the Ledger; mark them final once the season is over. Constructors level on points are split by their official position. Grand Prix and sprint points both count.</Tip>
    </div>
  );
}
