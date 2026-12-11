import { useEffect, useState } from "react";
import { SETTING_DEFS, activeConstructorCap, isValidSettingValue } from "../rules";
import { Close, CountryFlag, WheelNut } from "../icons";
import { addSubstitute, removeOverride, saveSettings, updateRace } from "../lib/actions";
import IconKey from "./IconKey";
import {
  Button, C, FONT, Modal, SectionTitle, Tip, Toast, anim, card, inputStyle, smallLabel, tableHead, tableShell, useAction, useToast,
} from "./kit";
import { useLeague } from "./league";
import { SprintBadge } from "./Shell";

const toInput = iso => new Date(iso).toISOString().slice(0, 16); // UTC, for datetime-local
const fromInput = v => new Date(`${v}:00Z`).toISOString();

export default function SettingsTab() {
  const { data } = useLeague();
  const [toast, setToast] = useToast();
  const [busy, run] = useAction(setToast);
  const [showKey, setShowKey] = useState(false);
  const cancelled = data.races.filter(r => r.status === "cancelled").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {showKey && (
        <Modal onClose={() => setShowKey(false)} maxWidth={980} label="Icon key">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 18, color: C.textPrimary }}>ICON KEY</span>
            <button onClick={() => setShowKey(false)} aria-label="Close" style={{ border: `1px solid ${C.borderStrong}`, color: C.textMuted, width: 34, height: 34, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Close size={16} /></button>
          </div>
          <IconKey sizes={[20]} />
        </Modal>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <WheelNut size={24} style={{ color: C.textMuted }} />
        <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 19, color: C.textPrimary, flex: 1 }}>SETTINGS</span>
        <Button kind="ghost" onClick={() => setShowKey(true)}>Icon key</Button>
      </div>
      <Toast toast={toast} />

      <ValuesCard run={run} busy={busy} setToast={setToast} />

      <div style={{ ...card, display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: C.textSecondary, flexWrap: "wrap" }}>
        <span style={smallLabel}>Active-constructor cap</span>
        <b style={{ fontFamily: FONT.display, color: C.textPrimary }}>{activeConstructorCap(data.races)}</b> races per constructor
        <span style={{ color: C.textFaint }}>= {data.races.length - cancelled} races{cancelled ? ` (${cancelled} cancelled)` : ""} ÷ 2, rounded up. Calculated, not editable.</span>
      </div>

      <RacesCard run={run} busy={busy} />
      <SubstitutesCard run={run} busy={busy} />
    </div>
  );
}

function ValuesCard({ run, busy, setToast }) {
  const { data } = useLeague();
  const current = () => Object.fromEntries(SETTING_DEFS.map(d => [d.key, String(data.settings[d.field])]));
  const [vals, setVals] = useState(current);
  useEffect(() => { setVals(current()); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [data.settings]);
  const groups = [...new Set(SETTING_DEFS.map(d => d.group))];
  const dirty = SETTING_DEFS.some(d => vals[d.key] !== String(data.settings[d.field]));

  const save = () => {
    const out = {};
    for (const d of SETTING_DEFS) {
      const v = Number(vals[d.key]);
      if (!isValidSettingValue(d, v)) { setToast(`${d.label} must be a whole number from ${d.min} to ${d.max}.`, "error"); return; }
      out[d.key] = v;
    }
    run(() => saveSettings(out), "Settings saved. Every score and balance has been recalculated.");
  };

  return (
    <div style={{ ...card, display: "flex", flexDirection: "column", gap: 16, animation: anim("up", 40) }}>
      <div className="garage-grid">
        {groups.map(g => (
          <div key={g} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ ...smallLabel, color: C.red }}>{g}</span>
            {SETTING_DEFS.filter(d => d.group === g).map(d => (
              <label key={d.key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: C.textMuted }}>
                <span style={{ flex: 1 }}>{d.label}</span>
                <input type="number" step="1" min={d.min} max={d.max} value={vals[d.key]} onChange={e => setVals(v => ({ ...v, [d.key]: e.target.value }))} style={{ ...inputStyle, width: 70, textAlign: "right", fontFamily: FONT.display, fontSize: 12 }} />
                <span style={{ width: 22, fontSize: 11, color: C.textFaint }}>{d.unit}</span>
              </label>
            ))}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <Button kind="primary" disabled={busy || !dirty} onClick={save}>Save settings</Button>
        <Button kind="ghost" disabled={!dirty} onClick={() => setVals(current())}>Discard</Button>
        <Tip>changing a value recalculates the whole season. Whole numbers only: scoring never uses fractions.</Tip>
      </div>
    </div>
  );
}

function RacesCard({ run, busy }) {
  const { data } = useLeague();
  const cols = "40px minmax(150px,1fr) 170px 170px 120px 80px";
  const setStatus = (r, status) => {
    if (status === "cancelled" && !window.confirm(`Mark ${r.name} as cancelled? Nobody scores or pays, and its announcements stop counting.`)) return;
    run(() => updateRace(r.id, { status }), `${r.name} is now ${status}.`);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <SectionTitle>Calendar and draft locks (UTC)</SectionTitle>
      <div style={tableShell}>
        <div style={{ overflowX: "auto" }}>
          <div style={{ minWidth: 760 }}>
            <div style={{ display: "grid", gridTemplateColumns: cols, gap: 8, ...tableHead }}>
              <span>Rd</span><span>Race</span><span>Draft lock</span><span>Race start</span><span>Status</span><span title="Let picks and announcements through after the lock">Unlock</span>
            </div>
            {data.races.map(r => (
              <div key={r.id} style={{ display: "grid", gridTemplateColumns: cols, gap: 8, alignItems: "center", padding: "6px 20px", borderTop: `1px solid ${C.rowLine}`, fontSize: 13 }}>
                <span style={{ fontFamily: FONT.label, fontSize: 10, fontWeight: 700, color: C.textFaint }}>R{r.round}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 7, color: C.textBody }}><CountryFlag code={r.countryCode} size={11} />{r.name}{r.hasSprint && <SprintBadge small />}</span>
                <input type="datetime-local" defaultValue={toInput(r.draftLockAt)} key={`l${r.draftLockAt}`} aria-label={`${r.name} draft lock`}
                  onBlur={e => e.target.value && fromInput(e.target.value) !== new Date(r.draftLockAt).toISOString() && run(() => updateRace(r.id, { draft_lock_at: fromInput(e.target.value) }), `${r.name} draft lock updated.`)}
                  style={{ ...inputStyle, padding: "4px 6px", fontSize: 12, colorScheme: "dark" }} />
                <input type="datetime-local" defaultValue={toInput(r.raceAt)} key={`r${r.raceAt}`} aria-label={`${r.name} race start`}
                  onBlur={e => e.target.value && fromInput(e.target.value) !== new Date(r.raceAt).toISOString() && run(() => updateRace(r.id, { race_at: fromInput(e.target.value) }), `${r.name} race start updated.`)}
                  style={{ ...inputStyle, padding: "4px 6px", fontSize: 12, colorScheme: "dark" }} />
                <select value={r.status} disabled={busy} onChange={e => setStatus(r, e.target.value)} aria-label={`${r.name} status`} style={{ ...inputStyle, padding: "4px 6px", fontSize: 12, color: r.status === "cancelled" ? C.redLight : r.status === "complete" ? C.greenLight : C.textBody }}>
                  <option value="scheduled">Scheduled</option>
                  <option value="complete">Complete</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <input type="checkbox" checked={r.draftUnlocked} disabled={busy} aria-label={`Unlock ${r.name}`}
                  onChange={e => run(() => updateRace(r.id, { draft_unlocked: e.target.checked }), `${r.name} draft ${e.target.checked ? "unlocked" : "relocked"}.`)}
                  style={{ width: 15, height: 15, accentColor: C.red, cursor: "pointer" }} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <Tip>times are UTC, taken from formula1.com. The lock is the start of the weekend's first qualifying session (Sprint Qualifying on sprint weekends). "Unlock" lets a missed draft be finished after the lock.</Tip>
    </div>
  );
}

function SubstitutesCard({ run, busy }) {
  const { data, lk } = useLeague();
  const [form, setForm] = useState({ raceId: "", subId: "", replacesId: "" });
  const subs = data.overrides.filter(o => o.replacesDriverId).sort((a, b) => (lk.race.get(a.raceId)?.round ?? 0) - (lk.race.get(b.raceId)?.round ?? 0));
  const add = () => {
    if (!form.raceId || !form.subId || !form.replacesId) return;
    run(async () => { await addSubstitute(form.raceId, form.subId, form.replacesId); setForm({ raceId: "", subId: "", replacesId: "" }); },
      `${lk.driver.get(form.subId)?.name} subs for ${lk.driver.get(form.replacesId)?.name} at ${lk.race.get(form.raceId)?.name}.`);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <SectionTitle>Substitute drivers</SectionTitle>
      <div style={{ ...card, display: "flex", flexDirection: "column", gap: 10 }}>
        {!subs.length && <span style={{ fontSize: 13, color: C.textFaint }}>No substitutes this season yet.</span>}
        {subs.map(o => (
          <div key={o.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: C.textSecondary }}>
            <CountryFlag code={lk.race.get(o.raceId)?.countryCode ?? ""} size={11} />
            <span style={{ width: 120 }}>R{lk.race.get(o.raceId)?.round} {lk.race.get(o.raceId)?.name}</span>
            <b style={{ color: C.textPrimary }}>{lk.driver.get(o.driverId)?.name}</b> for {lk.driver.get(o.replacesDriverId)?.name}
            <Button kind="small" disabled={busy} style={{ marginLeft: "auto" }} onClick={() => window.confirm("Remove this substitution?") && run(() => removeOverride(o.id), "Substitution removed.")}>Remove</Button>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", paddingTop: 6, borderTop: `1px solid ${C.rowLine}` }}>
          <select value={form.raceId} onChange={e => setForm(f => ({ ...f, raceId: e.target.value }))} aria-label="Race" style={inputStyle}>
            <option value="">Race…</option>
            {data.races.filter(r => r.status !== "cancelled").map(r => <option key={r.id} value={r.id}>R{r.round} {r.name}</option>)}
          </select>
          <select value={form.subId} onChange={e => setForm(f => ({ ...f, subId: e.target.value }))} aria-label="Substitute" style={inputStyle}>
            <option value="">Substitute…</option>
            {data.drivers.map(d => <option key={d.id} value={d.id}>{d.name}{d.isSubstitute ? " (reserve)" : ""}</option>)}
          </select>
          <span style={{ fontSize: 13, color: C.textFaint }}>replaces</span>
          <select value={form.replacesId} onChange={e => setForm(f => ({ ...f, replacesId: e.target.value }))} aria-label="Replaced driver" style={inputStyle}>
            <option value="">Driver…</option>
            {data.drivers.filter(d => d.active && d.id !== form.subId).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <Button kind="primary" disabled={busy || !form.raceId || !form.subId || !form.replacesId} onClick={add} style={{ padding: "9px 16px" }}>Add</Button>
        </div>
        <Tip>a substitute takes the replaced driver's car. Entered before the draft lock, he replaces that driver in the draft pool; if the driver was already drafted, the substitute scores for whoever drafted him. The Stroll rule follows Stroll, not the car; Yuki's score doubles when he subs.</Tip>
      </div>
    </div>
  );
}
