# 2027 icon set

Every emoji from the 2026 app is gone. The icons are custom inline SVG React components in `src/icons/`, one file per icon, exported from `src/icons/index.ts`. The trash-talk humour moved into tooltips.

- **Style:** 24×24 grid, 1.75px stroke, round caps and joins, `currentColor`, with a little fill only for emphasis.
- **Props:** every icon takes `size`, `title` (the tooltip and `aria-label`; without it the icon is decorative and hidden from screen readers) and `className` (plus `style`).
- **Icon sheet:** `/icons` in the dev server (`npm run dev`, then open http://localhost:5173/icons) shows every icon at 16, 20, 24 and 32px with its usage rule.
- **In the app:** Settings → **Icon key** opens the same legend.
- **Source of truth:** `src/icons/registry.tsx` drives both views. Update this file when you change it.

## Icon map and usage rules

| Where | 2026 | 2027 icon (component) | Usage rule |
|---|---|---|---|
| App mark | racing-car emoji | Low front-view car with front wing (`AppMark`) | Header only (also the favicon) |
| Scoreboard tab | trophy emoji | Podium, three steps (`Podium`) | Tab and empty states |
| Draft tab | clipboard emoji | Steering wheel (`SteeringWheel`) | Tab, draft board title |
| Results tab | chequered-flag emoji | Chequered flag (`ChequeredFlag`) | Tab |
| Constructors tab (new) | none | Garage door (`GarageDoor`) | Tab |
| Ledger tab (new) | none | Stacked coins (`Coins`) | Tab, settlement banner |
| Settings tab (new) | none | Wheel nut (`WheelNut`) | Tab |
| Next-race countdown | chequered-flag emoji | Five start lights (`StartLights`, `lit` 1–5) | Lights fill red as race day nears: 1 light at 5+ days, 2 at 3–4 days, 3 at 2 days, 4 the day before, all 5 on race day |
| Race day | siren emoji | All five lights lit, pulsing (`StartLights lit={5} pulse`) | Race day only (under 24 hours to lights out) |
| Spoiler shield on / off | see-no-evil monkey / eye emoji | Helmet, visor down / visor up (`HelmetVisorDown`, `HelmetVisorUp`) | Header toggle |
| Race tie | handshake emoji | Two cars wheel-to-wheel (`WheelToWheel`) | Winner column when totals were level and the best-finisher tiebreak decided it (or a dead heat) |
| Open breakdown | magnifier emoji | Telemetry trace (`TelemetryTrace`) | Completed race rows |
| Tip text | light-bulb emoji | Team-radio headset (`RadioHeadset`) | Helper text ("Radio check: …") |
| Picks first | target emoji | Pole grid slot (`PoleSlot`) | Draft board header, constructor draft |
| Refresh / auto-fetch | refresh emoji | Wheel gun (`WheelGun`) | Fetch and replay buttons |
| Error / success | warning emoji / none | Yellow flag / green flag (`YellowFlag`, `GreenFlag`) | Message banners |
| Active constructor boost | "+15%" with trophy emoji, gold star | Two upward chevrons (`Boost`; was a DRS flap, changed at Steve's request) | On boosted drivers and the active-constructor selector |
| Pole bonus | text chip | Grid slot with "1" (`GridSlotOne`) | Breakdown chips |
| Fastest lap | text chip | Stopwatch, purple hand (`Stopwatch`) | Breakdown chips |
| Top speed (new) | none | Speedometer at the redline (`Speedometer`) | Breakdown chips |
| Most places gained | text chip | Overtake arrows (`OvertakeArrows`) | Breakdown chips |
| Sprint win / sprint pole | text chips | Lightning bolt with flag / with grid slot (`SprintWin`, `SprintPole`) | Breakdown chips |
| Sprint weekend badge | lightning emoji | Lightning bolt (`LightningBolt`) | Race lists and the countdown on sprint weekends |
| Stroll rule (new) | none | Shield with "6" (`StrollShield`) | On Stroll's row and his breakdown |
| Yuki ×2 (new) | none | "×2" badge (`TimesTwo`) | On Yuki's row when he subs |
| Race-win money (new) | none | Coin with chequered edge (`RaceWinCoin`) | Ledger, breakdown winner line |
| Prop 1 (new) | none | Constructors' cup (`ConstructorsCup`) | Ledger, Constructors tab |
| Prop 2 (new) | none | Two stacked bars with a plus (`CombinedBars`) | Ledger, Constructors tab |
| Best Value Pick (kept, decision 9) | gem emoji | Price tag (`ValueTag`) | Breakdown modal |
| Draft locked | lock emoji | Padlock (`Padlock`) | Draft board status, closed board |
| Saved pick / announced | tick character | Tick (`Check`) | Draft board rows, announcement list |
| Close | cross character | Close (`Close`) | Modal close buttons |
| Round flag | emoji country flags | Real country flag by ISO code (`CountryFlag`, MIT-licensed [flag-icons](https://github.com/lipis/flag-icons)) | Race lists, countdown, breakdown |

## Constructor form gauge (`FormGauge`)

This replaces the 2026 emoji scale (crown, rocket, huffing face, yawn, clown, poo, fire, construction). It's an arc gauge in the team colour with six fill levels, a trend arrow and a DNF marker. Logic lives in `src/rules/form.ts`.

1. **Form score:** the average finish of both cars over the constructor's last 3 completed Grands Prix (fewer early in the season). A car that didn't finish counts as 22nd. A substitute's result counts for the team he drove for.
2. **Fill levels and tooltips:**

   | Average finish | Level | Tooltip |
   |---|---|---|
   | ≤ 3.0 | 6 (full) | "Dominant — bow down" |
   | ≤ 6.0 | 5 | "Podium threat — rocket ship" |
   | ≤ 10.0 | 4 | "Points machine — so close" |
   | ≤ 14.0 | 3 | "Midfield — snooze" |
   | ≤ 18.0 | 2 | "Backmarker — clown car" |
   | > 18.0 | 1 | "Struggling — dumpster fire" |
   | No completed race | empty dashed outline | "Under construction" |

3. **Trend arrow:** the last race's average against the average of the two races before it. Two or more places better shows a green up arrow, two or more places worse a red down arrow, otherwise a grey steady bar. There's no arrow until 2 races of data.
4. **DNF marker:** a small red dot when either car didn't finish the most recent race. Tooltip: "Up in smoke".
5. **Where:** standing cards, the draft board, results entry, the breakdown modal and the Constructors garage. The spoiler shield hides it, because it gives away recent results.
