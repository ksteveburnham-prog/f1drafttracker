// Small league-aware pieces reused across tabs.
import { CountryFlag, DrsFlap, FormGauge, StrollShield, TimesTwo } from "../icons";
import { C, FONT, TeamDot, anim } from "./kit";
import { useLeague } from "./league";
import { SprintBadge } from "./Shell";

/** Constructor form gauge (replaces the 2026 emoji scale). Hidden behind the
 * spoiler shield, because it gives away recent results. */
export function Form({ constructorId, size = 18 }) {
  const { derived, lk, spoiler } = useLeague();
  const team = lk.team.get(constructorId);
  const f = derived.forms.get(constructorId);
  if (!team) return null;
  if (spoiler || !f) return <FormGauge size={size} level={0} color={team.color} title={`${team.name} — hidden by the spoiler shield`} style={{ color: C.textFaint }} />;
  const tip = `${team.name}: ${f.tooltip}${f.average != null ? ` (avg P${f.average.toFixed(1)} over ${f.racesUsed})` : ""}${f.dnfLastRace ? " · Up in smoke last time" : ""}`;
  return <FormGauge size={size} level={f.level} color={team.color} trend={f.trend} dnf={f.dnfLastRace} title={tip} style={{ color: C.textMuted }} />;
}

export function TeamName({ constructorId, form = true, size = 12 }) {
  const { lk } = useLeague();
  const team = lk.team.get(constructorId);
  if (!team) return <span style={{ fontSize: size, color: C.textFaint }}>No seat</span>;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: size, color: C.textMuted }}>
      {form ? <Form constructorId={constructorId} size={size + 5} /> : <TeamDot color={team.color} />}
      {team.name}
    </span>
  );
}

/** Rule markers on a driver: Stroll shield, Yuki ×2, DRS boost. */
export function DriverMarks({ driverId, raceId, boosted, size = 15 }) {
  const { lk, data } = useLeague();
  const d = lk.driver.get(driverId);
  const subbing = raceId && data.overrides.some(o => o.raceId === raceId && o.driverId === driverId && o.replacesDriverId);
  return (
    <>
      {d?.scoringRule === "stroll" && <StrollShield size={size} title="Stroll rule: flat 6 if he finishes, −3 if not; never boosted" style={{ color: C.textMuted }} />}
      {d?.scoringRule === "double_sub" && subbing && <TimesTwo size={size + 2} title="Yuki is subbing: his score is doubled" style={{ color: C.gold }} />}
      {boosted && <DrsFlap size={size} title="DRS open — active constructor boost" style={{ color: C.gold }} />}
    </>
  );
}

export function RaceLabel({ race, size = 14 }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <CountryFlag code={race.countryCode} size={Math.round(size * 0.8)} title={race.name} />
      {race.name}
    </span>
  );
}

/** Race chooser: a row of chips, as in 2026. */
export function RacePicker({ races, value, onChange, label }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, animation: anim("up", 0) }}>
      {label && <span style={{ fontFamily: FONT.label, fontWeight: 700, fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase", color: C.textMuted }}>{label}</span>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {races.map(r => {
          const active = value === r.id;
          const done = r.status === "complete";
          const cancelled = r.status === "cancelled";
          return (
            <button key={r.id} onClick={() => onChange(r.id)} title={cancelled ? `${r.name} — cancelled` : r.name} style={{
              display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 92,
              background: active ? (done ? "rgba(39,152,62,.14)" : "rgba(225,6,0,.14)") : C.surface,
              border: `1px solid ${active ? (done ? C.green : C.red) : C.hairline}`,
              borderRadius: 12, padding: "8px 10px", cursor: "pointer", opacity: cancelled ? 0.45 : 1,
              color: active ? C.textPrimary : C.textMuted, fontSize: 12, transition: "border-color .25s,background .25s",
              textDecoration: cancelled ? "line-through" : "none",
            }}>
              <span style={{ display: "flex", alignItems: "center", gap: 5, fontFamily: FONT.label, fontWeight: 700, fontSize: 9, letterSpacing: "0.1em", color: done ? C.greenLight : C.redLight }}>
                R{r.round}{r.hasSprint && <SprintBadge small />}
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, lineHeight: 1.2 }}>
                <CountryFlag code={r.countryCode} size={11} />{r.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
