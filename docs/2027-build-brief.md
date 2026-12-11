# F1 Draft Tracker 2027: Build Brief for Claude Code

Owner: Steve (ksteveburnham-prog). Written 2026-12-10.
Repo: `ksteveburnham-prog/f1drafttracker`, cloned on Steve's Mac.
Goal: build the 2027 three-player version of the app on a new branch. Keep the same data model, UI, layout and behaviour as the 2026 app, apply the 2027 rules, and redesign every icon. Deliver a **local working prototype** for Steve's review. **Do not deploy anything to the cloud.**

---

## How to start

1. Save this file in the repo as `docs/2027-build-brief.md`.
2. Open Claude Code in the repo folder and say:
   > Read docs/2027-build-brief.md and follow it. Do Section 1 first and wait for my answers before writing code.

---

## 0. Hard rules (never break these)

1. Never commit to, merge into, or push to `main`.
2. Never deploy. Do not run `vercel deploy`, do not create or change any Vercel project, and do not create a Supabase cloud project.
3. Never write to the 2026 Supabase project (`rzwfqpzzucsdjzzrnfcf`). Reading it for reference is fine.
4. The 2027 prototype runs entirely locally: Vite dev server plus a local Supabase stack (Supabase CLI, which needs Docker Desktop).
5. Never commit secrets. Keep `.env.local` in `.gitignore`.
6. The app never picks for a player: no automatic draft picks and no automatic active-constructor choices.
7. Stop and ask Steve when something in this brief is ambiguous or conflicts with the existing code. Don't guess on rules or money.

---

## 1. Before writing code: inventory and confirm

1. Read the whole repo: `src/App.jsx`, `src/lib/supabase.js`, `supabase/schema.sql`, `supabase/cron.sql`, `supabase/functions/*` (including `update-scores` / `update-scores-v2`), `package.json`, `vite.config.js` and any `vercel.json`. The repo is the source of truth for the 2026 look and behaviour; Section 3 is only a summary.
2. Check that Docker Desktop and the Supabase CLI are installed. If either is missing, tell Steve exactly what to install and wait.
3. Send Steve a short summary of what you found (screens, tables, views, functions, and every emoji or icon in use), then ask these questions and wait for answers:
   1. **Draft order with no results cutoff.** Proposed: the draft order is set from the scores at the moment the draft opens; a later results change does not redo a draft. OK?
   2. **2027 calendar.** Confirm the race list and dates you built from the official F1 calendar (Section 4.2).
   3. Anything in the existing code that conflicts with this brief.

---

## 2. Branch and deployment safety

1. Create branch `season-2027` from `main`.
2. The **first commit** on the branch must add (or update) `vercel.json` at the repo root with:
   ```json
   {
     "git": {
       "deploymentEnabled": {
         "season-2027": false
       }
     }
   }
   ```
   If a `vercel.json` already exists, merge this key in and keep everything else.
3. Commit in small, clearly named steps. Push `season-2027` to GitHub at the end (Section 8).
4. After pushing, run `vercel ls` (if the CLI is installed and logged in) or ask Steve to check the Vercel dashboard. Confirm that no deployment was created for `season-2027`. If one was, report it; don't delete anything yourself.
5. Note for later (not part of this build): when Steve approves, the 2027 app gets a **new** Vercel project with `season-2027` as its production branch, and this `deploymentEnabled` entry has to be removed then. The 2026 site stays at f1drafttracker.vercel.app as an archive.

---

## 3. What to replicate from 2026

Keep the same stack: React and Vite, Supabase (Postgres, Realtime, Edge Functions), and OpenF1 for results. Keep the same visual design: dark theme (`#0a0a0f` background, `#E8002D` accent), DM Sans, the same card, table, badge and button styles, the same layout and the same mobile behaviour. **Icons are the only visual change.**

Features to carry over, adapted for three players:

1. **Header:** title "F1 Fantasy **2027**", the spoiler-shield toggle (saved in localStorage), and a pill showing "Steve · Trevor · Christine".
2. **Settlement banner:** now a three-way ledger (Section 5).
3. **Tabs:** Scoreboard, Draft and Results, plus three new tabs: Constructors, Ledger and Settings. Tab labels shrink to icons on small screens.
4. **Race countdown** on the Scoreboard and Draft tabs, now also counting down to the draft lock time.
5. **Scoreboard:** standing cards for three players, and a race-by-race table (one column per player, plus a winner column). Tap a row to open the points-breakdown modal.
6. **Points-breakdown modal:** each driver's finishing points, the boost when it applies, and each bonus as an icon chip.
7. **Draft tab:** pick a race week, see the snake draft board (7 rounds, 21 picks) and who picks first and why, then save picks.
8. **Results tab:** auto-fetch from OpenF1, or manual entry.
9. **Realtime updates**, and the Supabase "returns null instead of []" guard (`?? []`) everywhere.
10. **Substitute drivers:** carry over the 2026 `race_driver_overrides` pattern. The effective constructor is the override if one exists, otherwise the driver's constructor.
11. **No new Slack notifications for 2027.** Don't wire 2027 results into Slack. Leave the 2026 function alone.

**Player picker (new):** an "I am…" selector (Steve, Trevor or Christine), remembered in localStorage on each device. There is no login. The picker sets whose active constructor you announce and whose picks you make. Entering a pick for a different player is allowed, but needs a confirmation: "You're picking for Trevor — continue?"

**Scoring in one place:** 2026 duplicated its scoring logic in the SQL view and the modal. In 2027, put all scoring and money rules in a single tested module (for example `src/rules/scoring.ts`). The UI and any edge function must use it. Any SQL views must match it, and the tests must prove that they do.

---

## 4. 2027 rules to implement

The full rulebook is the reference; this section is the implementation spec. All amounts and values marked ⚙️ must live in a `settings` table and be editable on the Settings tab.

### 4.1 Players and constructors
1. Players: Steve, Trevor, Christine.
2. 2027 grid (11 teams, 22 drivers):
   - Mercedes: Kimi Antonelli, George Russell
   - Ferrari: Lewis Hamilton, Charles Leclerc
   - Red Bull: Max Verstappen, Isack Hadjar
   - McLaren: Lando Norris, Oscar Piastri
   - Racing Bulls: Liam Lawson, Arvid Lindblad
   - Alpine: Pierre Gasly, Franco Colapinto
   - Haas: Ollie Bearman, Rafael Camara
   - Audi: Nico Hulkenberg, Gabriel Bortoleto
   - Williams: Carlos Sainz, Alex Albon
   - Aston Martin: Fernando Alonso, Lance Stroll
   - Cadillac: Sergio Perez, Valtteri Bottas
   - Also seed **Yuki Tsunoda** as an inactive substitute (no race seat).
3. Reuse the 2026 team colours. Real team logos are trademarks, so use team colours rather than logos.

### 4.2 Calendar
1. 24 Grands Prix, 10 sprint weekends. Build the full list from the official 2027 F1 calendar on formula1.com and confirm it with Steve (Section 1).
2. Known so far: the season opens in Bahrain (sprint) on Mar 12–14 and ends in Abu Dhabi (sprint) on Dec 12. The other sprint weekends are Australia, Japan, Monaco, Montreal, Silverstone, Monza, São Paulo and Lusail. Portugal (Jun 20) and Turkey (Oct 3) are on the calendar; Spain (Barcelona) and the Netherlands are off it.
3. Each race needs: round, name, ISO country code (for the flag), race date and time, `has_sprint`, `draft_lock_at` (the start of the first qualifying session that weekend, which is sprint qualifying on sprint weekends), and a status of scheduled, complete or cancelled.

### 4.3 Season setup (before Round 1)
1. **Karting qualifier screen:** record the three players' fastest-lap ranking.
   - The fastest player chooses either the first constructor pick or the Race 1 first pick, and picks last in the other.
   - The second fastest gets the first pick the fastest didn't choose.
   - The third fastest picks second in both.
2. **Constructor draft:** a two-round snake (1-2-3, then 3-2-1) using the karting order. Each player gets two constructors. Ownership is exclusive, and there are no swaps during the season.
3. **Race 1 driver-draft order** comes from the karting result.

### 4.4 Weekly driver draft
1. A fresh snake draft of all 22 drivers before every race. Each player takes **7**, so 21 picks are made and 1 driver is left over.

   | Seat | Picks |
   |---|---|
   | First | 1, 6, 7, 12, 13, 18, 19 |
   | Second | 2, 5, 8, 11, 14, 17, 20 |
   | Third | 3, 4, 9, 10, 15, 16, 21 |

2. **Order:** the lowest score in the previous scored race picks first and the winner picks last. A tie for lowest goes to the player who drafted the lowest-finishing classified driver (unclassified drivers are ignored). Show the reason on the board ("Christine picks first: lowest score at Miami").
3. **Lock:** no picks after `draft_lock_at`. One draft covers both the sprint and the Grand Prix.
4. **The app never auto-picks.** The draft waits for the player.
5. Any driver can be drafted by any player, including drivers from an opponent's constructors.
6. **Substitutes:** if a drafted driver is replaced, his team's substitute scores in his place. Use the overrides table for this.

### 4.5 Active constructor
1. Before each draft, every player announces which of their two constructors is **active** for that race. Everyone can see the announcement.
2. **The app never picks for a player.** The draft board stays closed until all three players have announced. Show who hasn't announced yet.
3. Each constructor is active for exactly ⚙️12 races. Once one constructor reaches 12, the other is the only one the player can announce, but the player still announces it.
4. A cancelled race's announcement doesn't count. With an odd number of completed races, the two constructors' uses may differ by one (the cap is the season's race count ÷ 2, rounded up).
5. Show each player's remaining uses (for example "Mercedes 7 left · Haas 5 left").

### 4.6 Scoring (Grand Prix finish)
| Finish | Points | Active constructor |
|---|---|---|
| 1st | 30 | 35 |
| 2nd | 23 | 26 |
| 3rd | 19 | 22 |
| 4th | 17 | 20 |
| 5th | 16 | 18 |
| 6th–7th | 15 | 17 |
| 8th | 14 | 16 |
| 9th | 13 | 15 |
| 10th | 12 | 14 |
| 11th | 10 | 12 |
| 12th | 9 | 10 |
| 13th | 8 | 9 |
| 14th | 7 | 8 |
| 15th | 6 | 7 |
| 16th | 3 | 3 |
| 17th | 2 | 2 |
| 18th–22nd | 1 | 1 |
| DNF, DSQ, DNS | 0 | 0 |

1. **Boost:** ⚙️+15% on **finishing points only**, for drafted drivers whose car belongs to the player's active constructor that weekend. Compute `round_half_up(points × 1.15)` with integer arithmetic: `Math.floor((points * 115 + 50) / 100)` for points ≥ 0. Never use float multiplication.
2. **Bonuses** (never multiplied):
   - ⚙️Pole +5: the fastest qualifier, even if a grid penalty moves him back.
   - ⚙️Fastest lap +3: Grand Prix only.
   - ⚙️Top speed +2: the highest speed-trap reading in the Grand Prix. Drivers who tie each get +2.
   - ⚙️Most places gained +2: from the official starting grid to the classified finish, Grand Prix only. A pit-lane starter counts as starting last (22nd), and an unclassified driver can't win it. A tie goes to the driver who started lower on the grid.
   - ⚙️Sprint win +5.
   - ⚙️Sprint pole +3.
   - Sprints score bonuses only, not finishing points.
3. **Lance Stroll:** ⚙️a flat 6 in place of his finishing points if he is classified, or ⚙️−3 if he DNFs. A DSQ counts as a DNF. The boost never applies to him; his other bonuses count. If he doesn't start, his substitute scores normally (the rule follows Stroll, not the car).
4. **Yuki Tsunoda** (substitute appearances only): score him normally, including any boost and bonuses, then ⚙️×2.
5. **Race winner:** the highest total. If totals tie, the player whose best driver finished highest on Sunday wins (finishing position only, no bonuses).
6. **Results:** no cutoff. League scores follow the official classification whenever it changes (later penalties and appeals apply). Allow re-fetching or re-entering any race at any time; scores recompute.
7. **Cancelled race:** mark it cancelled. Nobody scores or pays.

### 4.7 Results data
1. Auto-fetch from OpenF1, and check the endpoints in its docs. You need: classified finishing order, DNF/DSQ status, the starting grid (including pit-lane starts), the qualifying result (pole), fastest lap, the speed-trap maximum (lap data `st_speed`), and the sprint result and sprint pole.
2. For any field that OpenF1 can't supply reliably, add it to manual entry. Manual entry must cover every field in 4.6, including grid position, a pit-lane-start flag and top speed.
3. 2027 data won't exist until March, so build test fixtures by replaying 2026 OpenF1 data.

---

## 5. Money (settled once, after the final race)

1. ⚙️**Race win:** $10 from each of the other two players.
2. ⚙️**Season points:** every pair of players settles $1 per point of difference in their season totals.
3. ⚙️**Prop 1:** whoever owns the real Constructors' Champion gets $50 from each of the other two. If nobody owns it, nobody pays. Constructors level on points are split by the official standings.
4. ⚙️**Prop 2:** whoever's two constructors have the most combined official championship points (Grand Prix plus sprint) gets $50 from each of the other two. If two players tie, the third pays each of them $25.
5. **Ledger tab:** a running "if the season ended today" view showing each pairwise balance, each player's net, and the race-win, points and prop components. The props use entered constructor standings: add a screen to enter final Constructors' Championship positions and points, plus optional running totals.
6. **Settlement banner:** the three nets and the biggest single debt ("Christine owes Steve $84").
7. Worked example that must pass in tests: season totals of 2,020 / 1,955 / 1,890 with 10 / 8 / 6 race wins, where A owns the champion and B wins Prop 2, nets **+$305 / +$50 / −$355**.

---

## 6. Icon redesign

**Goal:** replace every emoji and the generic flag graphic with a cohesive custom icon set that looks cooler and more "pit wall". There should be no emoji anywhere in the UI. The trash-talk humour moves into tooltips.

### 6.1 Style spec
1. Custom inline SVG React components in `src/icons/`, one file per icon, exported from `src/icons/index.ts`.
2. 24×24 grid, 1.75px stroke, round caps and joins, `currentColor`, and a minimal fill used only for emphasis. Motorsport line style: think telemetry screens and pit-wall graphics.
3. Each icon takes `size`, `title` (rendered as the tooltip and `aria-label`) and `className`.
4. Build an **icon sheet page** at `/icons` (dev only) that shows every icon at 16, 20, 24 and 32px on the dark background, with its name and usage rule.

### 6.2 Icon map and usage rules
| Where | 2026 | 2027 icon | Usage rule |
|---|---|---|---|
| App mark | 🏎 | Low front-view car with front wing | Header only |
| Scoreboard tab | 🏆 | Podium (three steps) | Tab and empty states |
| Draft tab | 📋 | Steering wheel | Tab, draft board title |
| Results tab | 🏁 | Chequered flag | Tab |
| Constructors tab (new) | none | Garage door | Tab |
| Ledger tab (new) | none | Stacked coins | Tab, settlement banner |
| Settings tab (new) | none | Wheel nut / wrench | Tab |
| Next-race countdown | 🏁 | Five start lights | Lights fill red as race day nears: 1 light at 5+ days, up to all 5 on race day |
| Race day | 🚨 | All five lights lit, pulsing | Race day only |
| Spoiler shield on / off | 🙈 / 👁 | Helmet, visor down / visor up | Header toggle |
| Race tie | 🤝 | Two cars wheel-to-wheel | Winner column on a tie |
| Open breakdown | 🔍 | Telemetry trace | Completed race rows |
| Tip text | 💡 | Team-radio headset | Helper text ("Radio check: …") |
| Picks first | 🎯 | Pole grid slot | Draft board header |
| Refresh / auto-fetch | 🔄 | Wheel gun | Fetch and refresh buttons |
| Error / success | ⚠️ / none | Yellow flag / green flag | Message banners |
| Active constructor boost | +15% 🏆 | DRS flap open | On boosted drivers and the active-constructor selector |
| Pole bonus | text chip | Grid slot with "1" | Breakdown chips |
| Fastest lap | text chip | Stopwatch, purple accent | Breakdown chips |
| Top speed (new) | none | Speedometer at the redline | Breakdown chips |
| Most places gained | text chip | Overtake arrows | Breakdown chips |
| Sprint win / sprint pole | text chips | Lightning bolt with flag / with grid slot | Breakdown chips |
| Stroll rule (new) | none | Shield with "6" | On Stroll's row and his breakdown |
| Yuki ×2 (new) | none | "×2" badge | On Yuki's row when he subs |
| Race-win money (new) | none | Coin with chequered edge | Ledger |
| Prop 1 (new) | none | Constructors' cup | Ledger, Constructors tab |
| Prop 2 (new) | none | Two stacked bars with a plus | Ledger, Constructors tab |
| Round flag | coloured flag graphic | Real country flag (SVG, by ISO code, from an MIT-licensed set such as `flag-icons`) | Race lists, countdown, breakdown |

### 6.3 Constructor form icon (replaces the 👑 🚀 😤 🥱 🤡 💩 🔥 🏗️ scale)
A **form gauge**: an arc gauge in the team colour, with 6 fill levels, a trend arrow and a DNF marker.

1. **Form score:** the average classified finish of both cars over that constructor's last 3 completed Grands Prix (fewer early in the season). A DNF counts as 22nd.
2. **Fill levels and tooltips** (the tooltips keep the 2026 humour):

   | Average finish | Level | Tooltip |
   |---|---|---|
   | ≤ 3.0 | 6 (full) | "Dominant — bow down" |
   | ≤ 6.0 | 5 | "Podium threat — rocket ship" |
   | ≤ 10.0 | 4 | "Points machine — so close" |
   | ≤ 14.0 | 3 | "Midfield — snooze" |
   | ≤ 18.0 | 2 | "Backmarker — clown car" |
   | > 18.0 | 1 | "Struggling — dumpster fire" |
   | No completed race | empty outline | "Under construction" |

3. **Trend arrow:** compare the last race's average with the average of the two races before it. Two or more places better shows an up arrow (green); two or more places worse shows a down arrow (red); otherwise it shows steady (grey). No arrow until there are 2 races of data.
4. **DNF marker:** a small red dot when either car failed to finish the most recent race. Tooltip: "Up in smoke".
5. Used everywhere the 2026 app showed the constructor emoji: standing cards, the draft board, results entry and the breakdown modal.

### 6.4 Icon documentation
Write `docs/ICONS.md`: every icon, where it's used, and its usage rule (copy the tables above and keep them up to date). Add an in-app "Icon key" link on the Settings tab that opens the same legend.

---

## 7. Data model (new local Supabase stack)

A fresh schema for 2027. Keep the 2026 table names where the meaning is the same, so the code feels familiar. A suggested shape (adjust it if the existing code argues otherwise, and tell Steve why):

- `players`
- `constructors`
- `player_constructors` (player, constructor, pick_no)
- `karting_results`
- `drivers` (active, is_substitute)
- `races` (round, name, country_code, race_at, draft_lock_at, has_sprint, status)
- `race_driver_overrides`
- `active_constructor_declarations` (race, player, constructor)
- `drafts` (race, player, driver, pick_no)
- `race_results` (race, driver, finish_position, classified, dsq, dns, grid_position, pit_lane_start, pole, fastest_lap, top_speed_kph, most_places_gained, sprint_win, sprint_pole)
- `constructor_standings` (constructor, position, points, is_final)
- `settings` (key, value)

Seed it with: players, constructors, the grid, the calendar, and default settings. Then add a **demo state** for review: a finished karting result and constructor draft, plus 5 completed rounds replayed from 2026 results mapped onto the 2027 grid, so every screen has realistic data. Make the demo seed easy to wipe (`npm run seed:clean`).

---

## 8. Tests and acceptance checks

Unit tests (Vitest) on the scoring and money module must cover:

1. Every row of the boosted table in 4.6, using integer rounding.
2. Stroll: classified (6, never boosted), DNF (−3), DSQ (−3), DNS (his substitute scores normally), and bonuses still added.
3. Yuki as a substitute: normal score including the boost, then ×2.
4. Most-places-gained tie goes to the lower starter; a pit-lane starter counts as starting 22nd.
5. A race-total tie goes to the best Sunday finisher.
6. A tie for lowest goes to the player who drafted the lowest classified finisher.
7. The active-constructor cap: 12 per constructor, only the other constructor can be announced once the cap is reached, cancelled races are excluded, and the draft stays closed until all three players have announced.
8. Pairwise money and the worked example in Section 5.7 (+$305 / +$50 / −$355).
9. The Prop 2 tie pays $25 to each tied player.

Manual review checklist (complete it yourself before notifying Steve):

1. `npm run dev` starts with no console errors.
2. All six tabs render on desktop and at 390px wide.
3. The full flow works locally: karting, constructor draft, announcing the active constructor, a weekly draft with the lock enforced, results by manual entry and by replayed fetch, the scoreboard, breakdown modal and ledger updating in realtime.
4. The spoiler shield hides every score and the ledger.
5. The icon sheet page shows every icon at every size, and no emoji remain in the UI (search the source).

---

## 9. Finish: notify Steve and stop

1. Write `docs/2027-review.md` covering:
   - how to run the prototype (exact commands)
   - what was built, screen by screen, with screenshots saved in `docs/review-shots/`
   - the icon sheet screenshot
   - any departure from this brief, and why
   - open questions
2. Push branch `season-2027`, then confirm that no Vercel deployment was created (Section 2.4).
3. Notify Steve:
   - If `SLACK_WEBHOOK_URL` is set in `.env.local`, post one message: "F1 Draft Tracker 2027 prototype is ready for local review on branch season-2027 — see docs/2027-review.md."
   - Always end the session with a short summary: what's done, how to run it, open questions.
4. **Stop.** Don't create cloud projects, merge, or deploy until Steve approves in writing.
