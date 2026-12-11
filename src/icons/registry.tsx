import type { ReactElement } from "react";
import AppMark from "./AppMark";
import Check from "./Check";
import ChequeredFlag from "./ChequeredFlag";
import Close from "./Close";
import Coins from "./Coins";
import CombinedBars from "./CombinedBars";
import ConstructorsCup from "./ConstructorsCup";
import CountryFlag from "./CountryFlag";
import DrsFlap from "./DrsFlap";
import FormGauge from "./FormGauge";
import GarageDoor from "./GarageDoor";
import GreenFlag from "./GreenFlag";
import GridSlotOne from "./GridSlotOne";
import HelmetVisorDown from "./HelmetVisorDown";
import HelmetVisorUp from "./HelmetVisorUp";
import LightningBolt from "./LightningBolt";
import OvertakeArrows from "./OvertakeArrows";
import Padlock from "./Padlock";
import Podium from "./Podium";
import PoleSlot from "./PoleSlot";
import RaceWinCoin from "./RaceWinCoin";
import RadioHeadset from "./RadioHeadset";
import Speedometer from "./Speedometer";
import SprintPole from "./SprintPole";
import SprintWin from "./SprintWin";
import StartLights from "./StartLights";
import SteeringWheel from "./SteeringWheel";
import Stopwatch from "./Stopwatch";
import StrollShield from "./StrollShield";
import { ACCENT } from "./Svg";
import TelemetryTrace from "./TelemetryTrace";
import TimesTwo from "./TimesTwo";
import ValueTag from "./ValueTag";
import WheelGun from "./WheelGun";
import WheelNut from "./WheelNut";
import WheelToWheel from "./WheelToWheel";
import YellowFlag from "./YellowFlag";

export interface IconEntry {
  name: string;
  replaces: string; // what 2026 used, in words (no emoji in the UI)
  where: string;
  rule: string;
  color?: string;
  render: (size: number) => ReactElement;
}

const MERC = "rgb(44,95,28)";

/** Every icon with where it's used and its usage rule. Drives the /icons
 * sheet, the in-app Icon key and docs/ICONS.md. */
export const ICON_REGISTRY: IconEntry[] = [
  { name: "AppMark", replaces: "racing-car emoji", where: "App mark", rule: "Header only", render: s => <AppMark size={s} title="F1 Fantasy 2027" /> },
  { name: "Podium", replaces: "trophy emoji", where: "Scoreboard tab", rule: "Tab and empty states", render: s => <Podium size={s} title="Scoreboard" /> },
  { name: "SteeringWheel", replaces: "clipboard emoji", where: "Draft tab", rule: "Tab, draft board title", render: s => <SteeringWheel size={s} title="Draft" /> },
  { name: "ChequeredFlag", replaces: "chequered-flag emoji", where: "Results tab", rule: "Tab", render: s => <ChequeredFlag size={s} title="Results" /> },
  { name: "GarageDoor", replaces: "new", where: "Constructors tab", rule: "Tab", render: s => <GarageDoor size={s} title="Constructors" /> },
  { name: "Coins", replaces: "new", where: "Ledger tab", rule: "Tab, settlement banner", render: s => <Coins size={s} title="Ledger" /> },
  { name: "WheelNut", replaces: "new", where: "Settings tab", rule: "Tab", render: s => <WheelNut size={s} title="Settings" /> },
  { name: "StartLights", replaces: "chequered-flag emoji", where: "Next-race countdown", rule: "Lights fill red as race day nears: 1 light at 5+ days, up to all 5 on race day", render: s => <StartLights size={s} lit={3} title="Next race in 2 days" /> },
  { name: "StartLights (race day)", replaces: "siren emoji", where: "Race day", rule: "All five lights lit, pulsing; race day only", render: s => <StartLights size={s} lit={5} pulse title="Race day" /> },
  { name: "HelmetVisorDown", replaces: "see-no-evil monkey emoji", where: "Spoiler shield on", rule: "Header toggle", render: s => <HelmetVisorDown size={s} title="Spoiler shield on" /> },
  { name: "HelmetVisorUp", replaces: "eye emoji", where: "Spoiler shield off", rule: "Header toggle", render: s => <HelmetVisorUp size={s} title="Spoiler shield off" /> },
  { name: "WheelToWheel", replaces: "handshake emoji", where: "Race tie", rule: "Winner column when totals were level and the tiebreak decided it", render: s => <WheelToWheel size={s} title="Level on points — decided by best finisher" /> },
  { name: "TelemetryTrace", replaces: "magnifier emoji", where: "Open breakdown", rule: "Completed race rows", render: s => <TelemetryTrace size={s} title="Open the points breakdown" /> },
  { name: "RadioHeadset", replaces: "light-bulb emoji", where: "Tip text", rule: "Helper text (\"Radio check: …\")", render: s => <RadioHeadset size={s} title="Radio check" /> },
  { name: "PoleSlot", replaces: "target emoji", where: "Picks first", rule: "Draft board header", render: s => <PoleSlot size={s} title="Picks first" /> },
  { name: "WheelGun", replaces: "refresh emoji", where: "Refresh / auto-fetch", rule: "Fetch and refresh buttons", render: s => <WheelGun size={s} title="Fetch results" /> },
  { name: "YellowFlag", replaces: "warning emoji", where: "Error", rule: "Message banners", color: ACCENT.yellow, render: s => <YellowFlag size={s} title="Something went wrong" /> },
  { name: "GreenFlag", replaces: "none (tick emoji in toasts)", where: "Success", rule: "Message banners", color: ACCENT.green, render: s => <GreenFlag size={s} title="Saved" /> },
  { name: "DrsFlap", replaces: "\"+15%\" with trophy emoji, gold star", where: "Active-constructor boost", rule: "On boosted drivers and the active-constructor selector", color: "rgb(255,209,0)", render: s => <DrsFlap size={s} title="DRS open — active constructor boost" /> },
  { name: "GridSlotOne", replaces: "text chip", where: "Pole bonus", rule: "Breakdown chips", render: s => <GridSlotOne size={s} title="Pole" /> },
  { name: "Stopwatch", replaces: "text chip", where: "Fastest lap", rule: "Breakdown chips (purple hand)", render: s => <Stopwatch size={s} title="Fastest lap" /> },
  { name: "Speedometer", replaces: "new", where: "Top speed", rule: "Breakdown chips", render: s => <Speedometer size={s} title="Top speed" /> },
  { name: "OvertakeArrows", replaces: "text chip", where: "Most places gained", rule: "Breakdown chips", render: s => <OvertakeArrows size={s} title="Most places gained" /> },
  { name: "SprintWin", replaces: "text chip", where: "Sprint win", rule: "Breakdown chips", render: s => <SprintWin size={s} title="Sprint win" /> },
  { name: "SprintPole", replaces: "text chip", where: "Sprint pole", rule: "Breakdown chips", render: s => <SprintPole size={s} title="Sprint pole" /> },
  { name: "LightningBolt", replaces: "lightning emoji", where: "Sprint weekend badge", rule: "Race lists and the countdown, on sprint weekends", color: "rgb(227,97,0)", render: s => <LightningBolt size={s} title="Sprint weekend" /> },
  { name: "StrollShield", replaces: "new", where: "Stroll rule", rule: "On Stroll's row and his breakdown", render: s => <StrollShield size={s} title="Stroll rule: flat 6, or −3 if he doesn't finish" /> },
  { name: "TimesTwo", replaces: "new", where: "Yuki ×2", rule: "On Yuki's row when he subs", render: s => <TimesTwo size={s} title="Yuki substitute: score doubled" /> },
  { name: "RaceWinCoin", replaces: "new", where: "Race-win money", rule: "Ledger", color: "rgb(255,209,0)", render: s => <RaceWinCoin size={s} title="Race-win money" /> },
  { name: "ConstructorsCup", replaces: "new", where: "Prop 1", rule: "Ledger, Constructors tab", render: s => <ConstructorsCup size={s} title="Prop 1: owns the Constructors' Champion" /> },
  { name: "CombinedBars", replaces: "new", where: "Prop 2", rule: "Ledger, Constructors tab", render: s => <CombinedBars size={s} title="Prop 2: most combined constructor points" /> },
  { name: "ValueTag", replaces: "gem emoji", where: "Best Value Pick", rule: "Breakdown modal", color: "rgb(255,209,0)", render: s => <ValueTag size={s} title="Best value pick" /> },
  { name: "Padlock", replaces: "lock emoji", where: "Draft locked", rule: "Draft board status", render: s => <Padlock size={s} title="Draft locked" /> },
  { name: "Check", replaces: "tick character", where: "Saved pick / announced", rule: "Draft board rows, announcement list", render: s => <Check size={s} title="Done" /> },
  { name: "Close", replaces: "cross character", where: "Close", rule: "Modal close buttons", render: s => <Close size={s} title="Close" /> },
  { name: "CountryFlag", replaces: "emoji country flags", where: "Round flag", rule: "Race lists, countdown, breakdown (flag-icons SVG by ISO code)", render: s => <CountryFlag code="gb" size={Math.round(s * 0.75)} title="Great Britain" /> },
];

export const FORM_GAUGE_SAMPLES = [
  { level: 6 as const, avg: "≤ 3.0", tooltip: "Dominant — bow down", trend: "up" as const },
  { level: 5 as const, avg: "≤ 6.0", tooltip: "Podium threat — rocket ship", trend: "steady" as const },
  { level: 4 as const, avg: "≤ 10.0", tooltip: "Points machine — so close", trend: null },
  { level: 3 as const, avg: "≤ 14.0", tooltip: "Midfield — snooze", trend: "down" as const },
  { level: 2 as const, avg: "≤ 18.0", tooltip: "Backmarker — clown car", trend: null },
  { level: 1 as const, avg: "> 18.0", tooltip: "Struggling — dumpster fire", trend: "down" as const, dnf: true },
  { level: 0 as const, avg: "No completed race", tooltip: "Under construction", trend: null },
].map(s => ({ ...s, render: (size: number) => <FormGauge size={size} level={s.level} color={MERC} trend={s.trend} dnf={"dnf" in s ? s.dnf : false} title={s.tooltip} /> }));
