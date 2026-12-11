import { useEffect, useMemo, useState } from "react";
import { effectiveConstructor, isRaceActive } from "../rules";
import { ChequeredFlag, WheelGun } from "../icons";
import { fetchResults, saveResults } from "../lib/actions";
import { DriverMarks, RacePicker, TeamName } from "./bits";
import { Button, C, FONT, Tip, Toast, anim, fmtLocal, inputStyle, tableHead, tableShell, useAction, usePersistedState, useToast } from "./kit";
import { nextRace, useLeague } from "./league";

const STATUSES = [["finished", "Finished"], ["dnf", "DNF"], ["dsq", "DSQ"], ["dns", "DNS"]];

function blank() {
  return { status: "", finishPosition: "", gridPosition: "", pitLaneStart: false, pole: false, fastestLap: false, topSpeedKph: "", sprintWin: false, sprintPole: false };
}

function validate(rows, hasSprint) {
  const errs = [];
  const finishers = rows.filter(r => r.status === "finished");
  if (finishers.some(r => !r.finishPosition)) errs.push("every finisher needs a position");
  const dup = (vals, what) => { const seen = new Set(); for (const v of vals) { if (seen.has(v)) { errs.push(`${what} ${v} is used twice`); return; } seen.add(v); } };
  dup(rows.filter(r => r.finishPosition).map(r => r.finishPosition), "position");
  dup(rows.filter(r => r.gridPosition).map(r => r.gridPosition), "grid slot");
  for (const [k, label] of [["pole", "pole"], ["fastestLap", "fastest lap"], ...(hasSprint ? [["sprintWin", "sprint win"], ["sprintPole", "sprint pole"]] : [])]) {
    if (rows.filter(r => r[k]).length > 1) errs.push(`only one driver can have ${label}`);
  }
  return errs;
}

export default function ResultsTab() {
  const { data, lk } = useLeague();
  const [toast, setToast] = useToast();
  const [busy, run] = useAction(setToast);
  const upcoming = nextRace(data.races);
  const [stored, setSelRace] = usePersistedState("f1app27.resultsRace", "");
  const selRace = data.races.some(r => r.id === stored) ? stored : (upcoming ?? data.races[0])?.id;
  // Pin the default so finishing a race doesn't jump the page to the next one.
  useEffect(() => { if (selRace && selRace !== stored) setSelRace(selRace); }, [selRace, stored, setSelRace]);
  const race = lk.race.get(selRace);
  const [form, setForm] = useState({});

  const seatDrivers = useMemo(() => {
    if (!race) return [];
    const overrides = data.overrides.filter(o => o.raceId === race.id);
    const withResult = new Set(data.results.filter(r => r.raceId === race.id).map(r => r.driverId));
    return data.drivers
      .filter(d => isRaceActive(d, race.id, overrides) || withResult.has(d.id))
      .map(d => ({ ...d, car: effectiveConstructor(d, race.id, data.overrides, lk.driver) }))
      .sort((a, b) => (lk.team.get(a.car)?.name ?? "zz").localeCompare(lk.team.get(b.car)?.name ?? "zz") || a.name.localeCompare(b.name));
  }, [race, data, lk]);

  useEffect(() => {
    if (!race) return;
    const f = {};
    for (const d of seatDrivers) {
      const ex = data.results.find(r => r.raceId === race.id && r.driverId === d.id);
      f[d.id] = ex
        ? { ...ex, finishPosition: ex.finishPosition ?? "", gridPosition: ex.gridPosition ?? "", topSpeedKph: ex.topSpeedKph ?? "" }
        : blank();
    }
    setForm(f);
  }, [race, seatDrivers, data.results]);

  const upd = (id, field, val) => setForm(prev => ({ ...prev, [id]: { ...prev[id], [field]: val } }));

  const save = () => {
    const rows = Object.entries(form).filter(([, v]) => v.status).map(([driverId, v]) => ({
      driverId, status: v.status,
      finishPosition: v.finishPosition === "" ? null : Number(v.finishPosition),
      gridPosition: v.gridPosition === "" ? null : Number(v.gridPosition),
      pitLaneStart: !!v.pitLaneStart, pole: !!v.pole, fastestLap: !!v.fastestLap,
      topSpeedKph: v.topSpeedKph === "" ? null : Number(v.topSpeedKph),
      sprintWin: race.hasSprint && !!v.sprintWin, sprintPole: race.hasSprint && !!v.sprintPole,
    }));
    if (!rows.length) { setToast("Set a status for at least one driver.", "error"); return; }
    const errs = validate(rows, race.hasSprint);
    if (errs.length) { setToast(`Can't save: ${errs.join("; ")}.`, "error"); return; }
    run(() => saveResults(race.id, rows, "manual"), `Results saved for ${race.name}: ${rows.length} drivers. Scores recalculated.`);
  };

  const doFetch = replay => {
    if (race.status === "complete" && !window.confirm(`Replace the saved ${race.name} results with ${replay ? "the replayed 2026 data" : "OpenF1's latest classification"}?`)) return;
    run(() => fetchResults(data, race, { replay }), out => `${race.name}: ${out.count} drivers loaded from ${replay ? "2026 replay" : "OpenF1"} (${out.meetingName}).${out.unmatched.length ? ` Not on the grid, skipped: ${out.unmatched.join(", ")}.` : ""}`);
  };

  if (!race) return null;
  const cols = `minmax(150px,1fr) 150px 96px 60px 60px 48px 44px 40px 74px${race.hasSprint ? " 40px 40px" : ""}`;
  const center = { textAlign: "center" };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <RacePicker races={data.races} value={selRace} onChange={setSelRace} label="Select race" />

      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", animation: anim("up", 60) }}>
        <Button kind="outline" disabled={busy || race.status === "cancelled"} onClick={() => doFetch(false)}>
          <WheelGun size={16} />{busy ? "Fetching…" : `Fetch R${race.round} from OpenF1`}
        </Button>
        {race.replayMeetingKey && (
          <Button kind="ghost" disabled={busy} onClick={() => doFetch(true)} title={`Replay 2026 OpenF1 meeting ${race.replayMeetingKey}`}>
            <WheelGun size={16} />Replay 2026 data
          </Button>
        )}
        <span style={{ fontSize: 12, color: C.textFaint }}>
          {race.status === "cancelled" ? "Cancelled — nobody scores or pays."
            : race.resultsUpdatedAt ? `Last saved ${fmtLocal(race.resultsUpdatedAt)} from ${race.resultsSource === "replay" ? "2026 replay" : race.resultsSource === "openf1" ? "OpenF1" : "manual entry"}.`
              : "No results yet."}
        </span>
      </div>
      <Tip>results have no cutoff. Fetch again or re-enter any race whenever the official classification changes, and every score recalculates. OpenF1 doesn't report pit-lane starts: tick the box below when it matters for most places gained.</Tip>
      <Toast toast={toast} />

      <div style={{ display: "flex", flexDirection: "column", gap: 12, animation: anim("up", 120) }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: FONT.display, fontWeight: 700, fontSize: 17, color: C.textPrimary, letterSpacing: "0.03em" }}>
          <ChequeredFlag size={20} style={{ color: C.textMuted }} />{race.name.toUpperCase()} — MANUAL ENTRY
        </span>
        <div style={tableShell}>
          <div style={{ overflowX: "auto" }}>
            <div style={{ minWidth: race.hasSprint ? 920 : 840 }}>
              <div style={{ display: "grid", gridTemplateColumns: cols, gap: 6, ...tableHead }}>
                <span>Driver</span><span>Car</span><span>Status</span><span style={center}>Pos</span><span style={center}>Grid</span>
                <span style={center} title="Started from the pit lane (counts as 22nd)">Pit</span><span style={center}>Pole</span><span style={center}>FL</span>
                <span style={center} title="Speed-trap maximum, km/h">Top kph</span>
                {race.hasSprint && <><span style={center} title="Sprint win">SW</span><span style={center} title="Sprint pole">SP</span></>}
              </div>
              {seatDrivers.map(d => {
                const f = form[d.id] ?? blank();
                const box = field => (
                  <span style={center}><input type="checkbox" checked={!!f[field]} onChange={e => upd(d.id, field, e.target.checked)} aria-label={`${d.name} ${field}`} style={{ width: 15, height: 15, cursor: "pointer", accentColor: C.red }} /></span>
                );
                const numIn = (field, max, width = 50, step) => (
                  <span style={center}><input type="number" min="1" max={max} step={step} value={f[field] ?? ""} onChange={e => upd(d.id, field, e.target.value)} aria-label={`${d.name} ${field}`}
                    style={{ ...inputStyle, width, padding: "5px 6px", textAlign: "center", fontFamily: FONT.display, fontSize: 12 }} /></span>
                );
                return (
                  <div key={d.id} style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "center", padding: "6px 20px", borderTop: `1px solid ${C.rowLine}` }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: C.textBody, whiteSpace: "nowrap" }}>{d.name}<DriverMarks driverId={d.id} raceId={race.id} size={14} /></span>
                    <TeamName constructorId={d.car} />
                    <select value={f.status} onChange={e => upd(d.id, "status", e.target.value)} aria-label={`${d.name} status`}
                      style={{ ...inputStyle, padding: "5px 6px", color: f.status && f.status !== "finished" ? C.redLight : C.textBody }}>
                      <option value="">—</option>
                      {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    {numIn("finishPosition", 22)}
                    {numIn("gridPosition", 22)}
                    {box("pitLaneStart")}
                    {box("pole")}
                    {box("fastestLap")}
                    {numIn("topSpeedKph", 400, 68, "0.1")}
                    {race.hasSprint && <>{box("sprintWin")}{box("sprintPole")}</>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <Button kind="primary" disabled={busy || race.status === "cancelled"} onClick={save}>{busy ? "Saving…" : "Save results"}</Button>
          <span style={{ fontSize: 12, color: C.textFaint }}>
            Finished = took the chequered flag. A retired car keeps its official position for the record but scores as a DNF.
          </span>
        </div>
      </div>
    </div>
  );
}
