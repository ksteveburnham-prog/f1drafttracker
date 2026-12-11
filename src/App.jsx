import { useState } from "react";
import { YellowFlag } from "./icons";
import { useLeagueData } from "./lib/data";
import { supabaseConfigError } from "./lib/supabase";
import ConstructorsTab from "./ui/ConstructorsTab";
import DraftTab from "./ui/DraftTab";
import { C, FONT, Spinner, useCountUp, usePersistedState } from "./ui/kit";
import LedgerTab from "./ui/LedgerTab";
import { LeagueProvider } from "./ui/league";
import ResultsTab from "./ui/ResultsTab";
import ScoreboardTab from "./ui/ScoreboardTab";
import SettingsTab from "./ui/SettingsTab";
import { Header, Settlement, TabNav, VISIBLE_TABS } from "./ui/Shell";

function ConfigError({ message }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ maxWidth: 560, display: "flex", gap: 14, background: "rgba(255,209,0,.07)", border: "1px solid rgba(255,209,0,.35)", borderRadius: 14, padding: 22, color: "rgb(255,226,120)" }}>
        <YellowFlag size={28} style={{ color: C.gold }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ fontFamily: FONT.display, letterSpacing: "0.05em" }}>LOCAL DATABASE NOT CONFIGURED</b>
          <span style={{ fontSize: 14, lineHeight: 1.5 }}>{message}</span>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  if (supabaseConfigError) return <ConfigError message={supabaseConfigError} />;
  return <League />;
}

function League() {
  const { data, derived, loading, error, reload } = useLeagueData();
  const [storedTab, setTab] = usePersistedState("f1app27.tab", "scoreboard");
  const tab = VISIBLE_TABS.some(t => t.id === storedTab) ? storedTab : "scoreboard";
  const [me, setMe] = usePersistedState("f1app27.me", "");
  const [spoiler, setSpoiler] = useState(() => {
    try { return localStorage.getItem("f1app27.spoiler") === "true"; } catch { return false; }
  });
  const progress = useCountUp([tab, spoiler, !!data]);
  const toggleSpoiler = () => setSpoiler(prev => {
    try { localStorage.setItem("f1app27.spoiler", String(!prev)); } catch { /* private mode */ }
    return !prev;
  });

  if (!data) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg }}>
        {error
          ? <ConfigError message={`Couldn't load the league from the local database: ${error}. Is the local Supabase stack running? (npm run db:start)`} />
          : loading && <Spinner />}
      </div>
    );
  }

  const meId = data.players.some(p => p.id === me) ? me : null;
  const ctx = { data, derived, reload, me: meId, setMe, spoiler, toggleSpoiler };

  return (
    <LeagueProvider value={ctx}>
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: C.bg, color: C.textBody, fontFamily: FONT.body }}>
        <Header />
        {!spoiler && <Settlement progress={progress} />}
        <TabNav tab={tab} setTab={setTab} />
        <main className="shell-main" style={{ flex: 1, maxWidth: 1180, margin: "0 auto", width: "100%" }}>
          {error && <div style={{ marginBottom: 16, color: C.redLight, fontSize: 13 }}>Realtime refresh failed: {error}</div>}
          {tab === "scoreboard" && <ScoreboardTab progress={progress} />}
          {tab === "draft" && <DraftTab />}
          {tab === "results" && <ResultsTab />}
          {tab === "constructors" && <ConstructorsTab />}
          {tab === "ledger" && <LedgerTab progress={progress} />}
          {tab === "settings" && <SettingsTab />}
        </main>
      </div>
    </LeagueProvider>
  );
}
