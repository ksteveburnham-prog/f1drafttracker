import { MONEY_COMPONENTS } from "../rules";
import { Coins, CombinedBars, ConstructorsCup, HelmetVisorDown, Podium, RaceWinCoin } from "../icons";
import { C, FONT, SectionTitle, Tip, anim, card, fmtMoney, seatStyle, smallLabel, tableHead, tableShell } from "./kit";
import { useLeague } from "./league";

const COMPONENT_META = {
  raceWins: { label: "Race wins", Icon: RaceWinCoin },
  points: { label: "Season points", Icon: Podium },
  prop1: { label: "Prop 1 — champion's owner", Icon: ConstructorsCup },
  prop2: { label: "Prop 2 — combined points", Icon: CombinedBars },
};

export default function LedgerTab({ progress }) {
  const { data, derived, lk, spoiler, toggleSpoiler } = useLeague();
  if (spoiler) {
    return (
      <div style={{ ...card, display: "flex", alignItems: "center", gap: 14 }}>
        <HelmetVisorDown size={30} style={{ color: C.orange }} />
        <span style={{ flex: 1, fontSize: 14, color: C.textMuted }}>The ledger is hidden by the spoiler shield.</span>
        <button onClick={toggleSpoiler} style={{ background: C.red, border: "none", borderRadius: 20, padding: "10px 20px", color: "#fff", fontFamily: FONT.label, fontWeight: 700, fontSize: 11, letterSpacing: "0.07em", textTransform: "uppercase", cursor: "pointer" }}>Reveal</button>
      </div>
    );
  }
  const { ledger, season } = derived;
  const s = data.settings;
  const ids = ledger.players;
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
  const colTemplate = `minmax(210px,1fr) repeat(${ids.length},110px)`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Coins size={26} style={{ color: C.gold }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 19, color: C.textPrimary, letterSpacing: "0.03em" }}>LEDGER</span>
          <span style={{ fontSize: 12, color: C.textFaint }}>If the season ended today, after {season.outcomes.length} scored race{season.outcomes.length === 1 ? "" : "s"}. Settled once, after the final race.</span>
        </div>
      </div>

      <div className="standings-grid">
        {ids.map((id, i) => {
          const p = lk.player.get(id);
          const net = ledger.nets[id];
          return (
            <div key={id} style={{ ...card, display: "flex", alignItems: "center", gap: 14, borderColor: net > 0 ? "rgba(39,152,62,.35)" : net < 0 ? "rgba(225,6,0,.3)" : C.hairline, animation: anim("up", 40 + i * 70) }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: seatStyle(p).color }} />
              <span style={{ flex: 1, fontFamily: FONT.display, fontWeight: 700, fontSize: 17, color: C.textPrimary }}>{p?.name}</span>
              <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 26, color: net > 0 ? C.greenLight : net < 0 ? C.redLight : C.textMuted }}>{fmtMoney(net * progress)}</span>
                <span style={{ ...smallLabel, fontSize: 9, color: C.textFaint }}>Net</span>
              </span>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12, animation: anim("up", 120) }}>
        <SectionTitle>Head to head</SectionTitle>
        <div className="standings-grid">
          {pairs.map(([a, b]) => {
            const bal = ledger.pairwise[a][b]; // > 0: b owes a
            const [creditor, debtor] = bal >= 0 ? [a, b] : [b, a];
            const amount = Math.abs(bal);
            return (
              <div key={`${a}-${b}`} style={{ ...card, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ fontSize: 14, color: C.textSecondary }}>
                  {amount === 0 ? <>{lk.player.get(a)?.name} and {lk.player.get(b)?.name} are square</>
                    : <><b style={{ color: seatStyle(lk.player.get(debtor)).text }}>{lk.player.get(debtor)?.name}</b> owes <b style={{ color: seatStyle(lk.player.get(creditor)).text }}>{lk.player.get(creditor)?.name}</b>{" "}
                      <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 18, color: C.gold }}>${Math.round(amount * progress).toLocaleString()}</span></>}
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {MONEY_COMPONENTS.map(c => {
                    const flow = ledger.flows[c];
                    const v = flow[debtor][creditor] - flow[creditor][debtor];
                    const M = COMPONENT_META[c];
                    return (
                      <span key={c} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.textMuted }}>
                        <M.Icon size={14} /> <span style={{ flex: 1 }}>{M.label}</span>
                        <span style={{ fontFamily: FONT.display, fontSize: 11, color: v > 0 ? C.textSecondary : v < 0 ? C.redLight : C.textFaint }}>{v === 0 ? "—" : `${v < 0 ? "−" : ""}$${Math.abs(v)}`}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12, animation: anim("up", 160) }}>
        <SectionTitle>Where the money comes from</SectionTitle>
        <div style={tableShell}>
          <div style={{ overflowX: "auto" }}>
            <div style={{ minWidth: 540 }}>
              <div style={{ display: "grid", gridTemplateColumns: colTemplate, ...tableHead }}>
                <span>Component</span>
                {ids.map(id => <span key={id} style={{ textAlign: "right", color: seatStyle(lk.player.get(id)).text }}>{lk.player.get(id)?.name}</span>)}
              </div>
              {MONEY_COMPONENTS.map(c => {
                const M = COMPONENT_META[c];
                const pending = (c === "prop1" && !ledger.prop1) || (c === "prop2" && !ledger.prop2);
                return (
                  <div key={c} style={{ display: "grid", gridTemplateColumns: colTemplate, alignItems: "center", padding: "12px 20px", borderTop: `1px solid ${C.rowLine2}` }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13, color: C.textBody }}>
                      <M.Icon size={18} style={{ color: C.gold }} />{M.label}
                      {pending && <span style={{ fontSize: 11, color: C.textFaint }}>· awaiting standings</span>}
                    </span>
                    {ids.map(id => {
                      const v = ledger.netsByComponent[c][id];
                      return <span key={id} style={{ textAlign: "right", fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: v > 0 ? C.greenLight : v < 0 ? C.redLight : C.textFaint }}>{v === 0 ? "—" : fmtMoney(v)}</span>;
                    })}
                  </div>
                );
              })}
              <div style={{ display: "grid", gridTemplateColumns: colTemplate, alignItems: "center", padding: "14px 20px", background: C.surfaceRaised, borderTop: `2px solid ${C.hairline}` }}>
                <span style={smallLabel}>Net</span>
                {ids.map(id => <span key={id} style={{ textAlign: "right", fontFamily: FONT.display, fontSize: 16, fontWeight: 800, color: C.gold }}>{fmtMoney(ledger.nets[id])}</span>)}
              </div>
            </div>
          </div>
        </div>
        <Tip>
          race win ${s.raceWinPayment} from each of the other two · ${s.dollarsPerPoint} per point of difference between every pair · Prop 1 ${s.prop1Payment} from each to the owner of the Constructors' Champion · Prop 2 ${s.prop2Payment} from each for the most combined constructor points (a two-way tie: the third pays each ${s.prop2TiePayment}). Amounts are on the Settings tab.
        </Tip>
      </div>
    </div>
  );
}
