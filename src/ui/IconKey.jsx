import { FORM_GAUGE_SAMPLES, ICON_REGISTRY } from "../icons";
import { C, FONT, smallLabel } from "./kit";

/** The icon legend (brief §6.4): every icon, where it's used, and its rule.
 * Shown from Settings → Icon key and, with all sizes, on /icons. */
export default function IconKey({ sizes = [24] }) {
  const grid = `minmax(170px,1.1fr) ${sizes.map(() => "44px").join(" ")} minmax(150px,1fr) minmax(220px,1.6fr)`;
  const head = { ...smallLabel, padding: "10px 14px", background: C.surfaceRaised };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ border: `1px solid ${C.hairline}`, borderRadius: 14, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <div style={{ minWidth: 640 + sizes.length * 44 }}>
            <div style={{ display: "grid", gridTemplateColumns: grid, alignItems: "center", ...head }}>
              <span>Icon</span>{sizes.map(s => <span key={s} style={{ textAlign: "center" }}>{s}px</span>)}<span>Where</span><span>Usage rule</span>
            </div>
            {ICON_REGISTRY.map(e => (
              <div key={e.name} style={{ display: "grid", gridTemplateColumns: grid, alignItems: "center", padding: "9px 14px", borderTop: `1px solid ${C.rowLine}`, fontSize: 13 }}>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ fontFamily: FONT.display, fontSize: 12, color: C.textPrimary }}>{e.name}</span>
                  <span style={{ fontSize: 11, color: C.textFaint }}>replaces {e.replaces}</span>
                </span>
                {sizes.map(s => <span key={s} style={{ display: "flex", justifyContent: "center", color: e.color ?? C.textSecondary }}>{e.render(s)}</span>)}
                <span style={{ color: C.textSecondary }}>{e.where}</span>
                <span style={{ color: C.textMuted }}>{e.rule}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span style={{ ...smallLabel, color: C.red }}>Constructor form gauge</span>
        <span style={{ fontSize: 13, color: C.textMuted }}>
          Average finish of both cars over the constructor's last 3 Grands Prix (a DNF counts as 22nd). Arrow: last race vs the two before it, 2+ places better (green up) or worse (red down), otherwise steady (grey); no arrow until 2 races. Red dot: a car didn't finish the latest race ("Up in smoke"). Used on standing cards, the draft board, results entry, the breakdown and the garage.
        </span>
        <div style={{ border: `1px solid ${C.hairline}`, borderRadius: 14, overflow: "hidden" }}>
          {FORM_GAUGE_SAMPLES.map(g => (
            <div key={g.level} style={{ display: "grid", gridTemplateColumns: `60px ${sizes.map(() => "44px").join(" ")} 140px 1fr`, alignItems: "center", padding: "8px 14px", borderTop: `1px solid ${C.rowLine}`, fontSize: 13 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 12, color: C.textPrimary }}>{g.level ? `Level ${g.level}` : "Empty"}</span>
              {sizes.map(s => <span key={s} style={{ display: "flex", justifyContent: "center", color: C.textMuted }}>{g.render(s)}</span>)}
              <span style={{ color: C.textSecondary }}>{g.avg}</span>
              <span style={{ color: C.textMuted }}>"{g.tooltip}"</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
