import { useState } from "react";
import { YellowFlag } from "./icons";
import { useLeagueData } from "./lib/data";
import { linkError, useSignIn } from "./lib/auth";
import { supabaseConfigError } from "./lib/supabase";
import ConstructorsTab from "./ui/ConstructorsTab";
import DraftTab from "./ui/DraftTab";
import { C, FONT, Spinner, useCountUp, usePersistedState } from "./ui/kit";
import LedgerTab from "./ui/LedgerTab";
import { LeagueProvider } from "./ui/league";
import ResultsTab from "./ui/ResultsTab";
import ScoreboardTab from "./ui/ScoreboardTab";
import SettingsTab from "./ui/SettingsTab";
import SignIn from "./ui/SignIn";
import { Header, Settlement, TABS, TabNav, VISIBLE_TABS } from "./ui/Shell";

function ConfigError({ message }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ maxWidth: 560, display: "flex", gap: 14, background: "rgba(255,209,0,.07)", border: "1px solid rgba(255,209,0,.35)", borderRadius: 14, padding: 22, color: "rgb(255,226,120)" }}>
        <YellowFlag size={28} style={{ color: C.gold }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ fontFamily: FONT.display, letterSpacing: "0.05em" }}>DATABASE NOT AVAILABLE</b>
          <span style={{ fontSize: 14, lineHeight: 1.5 }}>{message}</span>
        </div>
      </div>
    </div>
  );
}

// Organiser view: opening the app with ?organiser shows the hidden
// Constructors and Settings tabs on this device; ?organiser=off (or the
// header chip) hides them again. It's a hidden link, not a login.
const ORGANISER_KEY = "f1app27.organiser";

function readOrganiserFlag() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("organiser")) {
      if (params.get("organiser") === "off") localStorage.removeItem(ORGANISER_KEY);
      else localStorage.setItem(ORGANISER_KEY, "true");
      params.delete("organiser");
      const rest = params.toString();
      // Drop the flag from the address bar so the link isn't shared by accident.
      window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
    }
    return localStorage.getItem(ORGANISER_KEY) === "true";
  } catch {
    return false;
  }
}

export default function App() {
  if (supabaseConfigError) return <ConfigError message={supabaseConfigError} />;
  return <League />;
}

function League() {
  const { data, derived, loading, error, reload } = useLeagueData();
  const [storedTab, setTab] = usePersistedState("f1app27.tab", "scoreboard");
  const [organiser, setOrganiser] = useState(readOrganiserFlag);
  const tabs = organiser ? TABS : VISIBLE_TABS;
  const tab = tabs.some(t => t.id === storedTab) ? storedTab : "scoreboard";
  const exitOrganiser = () => {
    try { localStorage.removeItem(ORGANISER_KEY); } catch { /* private mode */ }
    setOrganiser(false);
  };
  const signIn = useSignIn();
  const [signInOpen, setSignInOpen] = useState(() => !!linkError);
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
          ? <ConfigError message={`Couldn't load the league: ${error}.${import.meta.env.DEV ? " Is the local Supabase stack running? (npm run db:start)" : " Try again in a minute."}`} />
          : loading && <Spinner />}
      </div>
    );
  }

  const ctx = { data, derived, reload, me: signIn.playerId, signIn, openSignIn: () => setSignInOpen(true), spoiler, toggleSpoiler, organiser, exitOrganiser };

  return (
    <LeagueProvider value={ctx}>
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: C.bg, color: C.textBody, fontFamily: FONT.body }}>
        <Header />
        {signInOpen && <SignIn onClose={() => setSignInOpen(false)} />}
        {!spoiler && <Settlement progress={progress} />}
        <TabNav tab={tab} setTab={setTab} tabs={tabs} />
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
