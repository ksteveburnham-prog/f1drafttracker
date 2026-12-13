// Header, settlement banner, tab nav and the next-race countdown.
import { signOut } from "../lib/auth";
import {
  AppMark, ChequeredFlag, Coins, CountryFlag, GarageDoor, HelmetVisorDown, HelmetVisorUp, LightningBolt, Podium,
  StartLights, SteeringWheel, WheelNut, lightsForCountdown,
} from "../icons";
import { C, FONT, anim, fmtDuration, fmtLocal, fmtUtc, seatStyle, smallLabel, useTick } from "./kit";
import { nextRace, useLeague } from "./league";

const pill = {
  fontFamily: FONT.label, fontWeight: 700, fontSize: 10, letterSpacing: "0.09em", textTransform: "uppercase",
  padding: "7px 14px", borderRadius: 20, whiteSpace: "nowrap",
};

export function Header() {
  const { data, me, signIn, openSignIn, spoiler, toggleSpoiler, organiser, exitOrganiser } = useLeague();
  const mePlayer = data.players.find(p => p.id === me);
  const Helmet = spoiler ? HelmetVisorDown : HelmetVisorUp;
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 40, background: "rgba(21,21,29,.92)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", borderBottom: "1px solid rgba(225,6,0,.28)" }}>
      <div className="shell-inner" style={{ maxWidth: 1180, margin: "0 auto", minHeight: 64, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", paddingTop: 8, paddingBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <AppMark size={26} title="F1 Fantasy 2027" style={{ color: C.red }} />
          <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 18, letterSpacing: "0.1em", color: C.textPrimary, whiteSpace: "nowrap" }}>
            F1 FANTASY <span style={{ color: C.red }}>2027</span>
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {mePlayer || signIn.email ? (
            <button
              onClick={signOut}
              title={mePlayer ? `Signed in as ${mePlayer.name}. Click to sign out.` : `${signIn.email} isn't one of the players. Click to sign out.`}
              style={{ ...pill, cursor: "pointer", background: mePlayer ? seatStyle(mePlayer).chip : "rgba(255,255,255,.05)", border: `1px solid ${mePlayer ? seatStyle(mePlayer).color : C.borderStrong}`, color: mePlayer ? seatStyle(mePlayer).text : C.textMuted }}
            >
              {mePlayer?.name ?? (signIn.checking ? "Signing in…" : "Not a player")} <span style={{ opacity: 0.75 }}>· sign out</span>
            </button>
          ) : !signIn.checking && (
            <button onClick={openSignIn} style={{ ...pill, cursor: "pointer", background: C.red, border: `1px solid ${C.red}`, color: "#fff" }}>Sign in</button>
          )}
          <button
            onClick={toggleSpoiler}
            title={spoiler ? "Spoiler shield on — scores hidden. Click to reveal." : "Spoiler shield off — click to hide scores."}
            style={{
              ...pill, display: "flex", alignItems: "center", gap: 7, cursor: "pointer",
              background: spoiler ? "rgba(227,97,0,.16)" : "rgba(255,255,255,.05)",
              border: `1px solid ${spoiler ? "rgba(227,97,0,.45)" : C.borderStrong}`,
              color: spoiler ? C.orangeLight : C.textMuted, transition: "background .25s,border-color .25s,color .25s",
            }}
          >
            <Helmet size={16} />
            <span className="hide-narrow">{spoiler ? "Spoilers hidden" : "Show scores"}</span>
          </button>
          {organiser && (
            <button
              onClick={exitOrganiser}
              title="Organiser view: Constructors and Settings are showing on this device. Click to hide them again."
              style={{ ...pill, display: "flex", alignItems: "center", gap: 6, cursor: "pointer", background: "rgba(255,209,0,.1)", border: "1px solid rgba(255,209,0,.4)", color: C.gold }}
            >
              <WheelNut size={14} />Organiser<span className="hide-narrow" style={{ color: C.textMuted }}> · exit</span>
            </button>
          )}
          <span style={{ ...pill, background: "rgba(225,6,0,.13)", color: C.redLight, border: "1px solid rgba(225,6,0,.32)" }}>
            {data.players.map(p => p.name).join(" · ")}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Settlement banner (decision 7): the money leader and what the other two
 * owe them head-to-head. */
export function Settlement({ progress }) {
  const { derived, lk } = useLeague();
  const s = derived.settlement;
  if (!s || !derived.season.outcomes.length) return null;
  const leader = lk.player.get(s.leaderId);
  return (
    <div style={{ position: "relative", overflow: "hidden", background: "linear-gradient(100deg,rgb(23,1,0),rgb(21,21,29) 60%)", borderBottom: "1px solid rgba(225,6,0,.24)" }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "38%", background: "linear-gradient(100deg,transparent,rgba(225,6,0,.16),transparent)", animation: "sheen 6s linear infinite" }} />
      <div className="shell-inner" style={{ position: "relative", maxWidth: 1180, margin: "0 auto", paddingTop: 16, paddingBottom: 16, display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
        <Coins size={28} title="Settlement" style={{ color: C.gold }} />
        <div style={{ flex: 1, minWidth: 240, display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={smallLabel}>Season settlement · if it ended today</span>
          <span style={{ fontSize: 16, color: C.textSecondary, display: "flex", flexWrap: "wrap", gap: "4px 14px", alignItems: "baseline" }}>
            <span><b style={{ color: seatStyle(leader).text }}>{leader?.name}</b> leads:</span>
            {s.debts.map(d => {
              const p = lk.player.get(d.playerId);
              const amt = Math.round(Math.abs(d.owesLeader) * progress);
              return (
                <span key={d.playerId}>
                  {d.owesLeader >= 0
                    ? <><b style={{ color: C.textPrimary }}>{p?.name}</b> owes </>
                    : <><b style={{ color: C.textPrimary }}>{leader?.name}</b> owes {p?.name} </>}
                  <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 20, color: C.gold }}>${amt.toLocaleString()}</span>
                </span>
              );
            })}
          </span>
        </div>
        <div style={{ display: "flex", gap: 22 }}>
          {derived.ledger.players.map(id => {
            const p = lk.player.get(id);
            const net = derived.ledger.nets[id];
            return (
              <div key={id} style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                <span style={{ ...smallLabel, color: seatStyle(p).text }}>{p?.name}</span>
                <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 16, color: net >= 0 ? C.textPrimary : C.textMuted }}>
                  {net < 0 ? "−" : "+"}${Math.round(Math.abs(net) * progress).toLocaleString()}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const TABS = [
  { id: "scoreboard", label: "Scoreboard", Icon: Podium },
  { id: "draft", label: "Draft", Icon: SteeringWheel },
  { id: "results", label: "Results", Icon: ChequeredFlag },
  { id: "constructors", label: "Constructors", Icon: GarageDoor, hidden: true },
  { id: "ledger", label: "Ledger", Icon: Coins },
  { id: "settings", label: "Settings", Icon: WheelNut, hidden: true },
];

// Constructors and Settings are hidden from the tab bar for now (Steve,
// 2026-12-11). Their screens are kept; set hidden: false to bring them back.
export const VISIBLE_TABS = TABS.filter(t => !t.hidden);

export function TabNav({ tab, setTab, tabs = VISIBLE_TABS }) {
  return (
    <nav style={{ background: "rgba(21,21,29,.7)", borderBottom: `1px solid ${C.hairline}` }}>
      <div className="shell-inner" style={{ maxWidth: 1180, margin: "0 auto", display: "flex", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        {tabs.map(t => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              title={t.label}
              aria-label={t.label}
              aria-current={active ? "page" : undefined}
              style={{
                flex: "1 0 auto", minWidth: 56, background: "none", border: "none", cursor: "pointer", padding: "16px 10px 13px",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: active ? C.textPrimary : C.textFaint,
                fontFamily: FONT.label, fontWeight: 700, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase",
                transition: "color .25s,border-color .3s", borderBottom: `3px solid ${active ? C.red : "transparent"}`,
              }}
            >
              <t.Icon size={18} />
              <span className="tab-label">{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** Countdown to the next race and its draft lock, with the five start lights. */
export function NextRaceCard() {
  const { data } = useLeague();
  const now = useTick(1000);
  const race = nextRace(data.races);
  if (!race) return null;
  const toRace = Date.parse(race.raceAt) - now;
  const toLock = Date.parse(race.draftLockAt) - now;
  const lit = lightsForCountdown(toRace);
  const raceDay = toRace > 0 && toRace < 86400000;
  const diff = Math.max(0, toRace);
  const pad = n => String(n).padStart(2, "0");
  const dd = Math.floor(diff / 86400000), hh = Math.floor((diff % 86400000) / 3600000), mm = Math.floor((diff % 3600000) / 60000), ss = Math.floor((diff % 60000) / 1000);
  const urgent = dd === 0 ? C.red : dd <= 3 ? C.orange : C.green;
  const cells = [
    { label: "Days", value: pad(dd), color: urgent },
    { label: "Hrs", value: pad(hh), color: C.textPrimary },
    { label: "Min", value: pad(mm), color: C.textPrimary },
    { label: "Sec", value: pad(ss), color: C.textMuted },
  ];
  const tint = dd <= 3 ? "rgba(225,6,0,.12)" : "rgba(39,152,62,.1)";
  const border = dd <= 3 ? "rgba(225,6,0,.3)" : "rgba(39,152,62,.28)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", background: `linear-gradient(100deg,${tint},rgb(21,21,29) 55%)`, border: `1px solid ${border}`, borderRadius: 16, padding: "18px 24px", animation: anim("up", 0) }}>
      <StartLights size={40} lit={lit} pulse={raceDay} title={raceDay ? "Race day" : `${lit} of 5 lights: ${dd} day${dd === 1 ? "" : "s"} to go`} style={{ color: C.textMuted }} />
      <div style={{ flex: 1, minWidth: 230, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={smallLabel}>{raceDay ? "Race day" : "Next race"}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 9, fontFamily: FONT.display, fontWeight: 700, fontSize: 18, color: C.textPrimary, letterSpacing: "0.03em" }}>
          ROUND {race.round} — <CountryFlag code={race.countryCode} size={15} title={race.name} /> {race.name}
        </span>
        <span style={{ fontSize: 12, color: C.textFaint }}>Lights out {fmtLocal(race.raceAt)}</span>
        <span style={{ fontSize: 12, color: toLock > 0 ? C.textMuted : C.redLight }}>
          {toLock > 0 ? <>Draft locks in <b style={{ color: C.textSecondary }}>{fmtDuration(toLock)}</b> · {fmtUtc(race.draftLockAt)}</> : <>Draft locked {fmtUtc(race.draftLockAt)}</>}
        </span>
      </div>
      {race.hasSprint && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: FONT.label, fontWeight: 700, fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase", color: C.orange, background: "rgba(227,97,0,.14)", border: "1px solid rgba(227,97,0,.35)", padding: "5px 10px", borderRadius: 6 }}>
          <LightningBolt size={12} /> Sprint
        </span>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        {cells.map(c => (
          <div key={c.label} style={{ minWidth: 58, background: "rgba(0,0,0,.35)", border: `1px solid ${C.hairline}`, borderRadius: 12, padding: "9px 6px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
            <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 20, color: c.color, lineHeight: 1 }}>{c.value}</span>
            <span style={{ ...smallLabel, fontSize: 8, color: C.textFaint }}>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SprintBadge({ small }) {
  return (
    <span title="Sprint weekend" style={{ display: "inline-flex", alignItems: "center", gap: 3, fontFamily: FONT.label, fontSize: 8, fontWeight: 700, letterSpacing: "0.06em", color: C.orange, background: "rgba(227,97,0,.14)", border: "1px solid rgba(227,97,0,.3)", padding: small ? "1px 4px" : "1px 5px", borderRadius: 4 }}>
      <LightningBolt size={10} />{small ? "" : "SPRINT"}
    </span>
  );
}
