# F1 Draft Tracker 2027: prototype review

Branch `season-2027`, built from `docs/2027-build-brief.md` with the answers in `docs/2027-decisions.md`. Everything runs locally: a Vite dev server plus a local Supabase stack in Docker. Nothing was deployed, `main` is untouched, and the 2026 Supabase project was never written to.

> **Update 2026-12-12:** 2027 is live, with email sign-in. See `docs/hosting.md`. This page describes the local prototype as reviewed. To make changes locally you now sign in too: run `npm run logins:local` once.

## How to run it

You need Docker Desktop running, the Supabase CLI (`brew install supabase/tap/supabase`) and Node 20 or later.

```bash
npm install
```

```bash
npm run db:start
```

```bash
npm run env:local
```

```bash
npm run seed:demo
```

```bash
npm run dev
```

Then open http://localhost:5173. The icon sheet is at http://localhost:5173/icons.

| Command | What it does |
|---|---|
| `npm run db:start` / `db:stop` | Start or stop the local Supabase stack (first start downloads its images) |
| `npm run db:reset` | Rebuild the local database from the migration and base seed (grid, calendar, settings) |
| `npm run env:local` | Write `.env.local` (git-ignored) pointing the app at the local stack |
| `npm run seed:demo` | Load the demo season (wipes any previous demo state first) |
| `npm run seed:clean` | Remove the demo state and keep the base seed, ready for a real season |
| `npm run slack` | Start the Slack draft bot (one-time setup in `docs/slack-draft.md`) |
| `npm test` | Run the 125 Vitest tests (rules, money, OpenF1 parser, seed checks, Slack bot) |
| `npm run typecheck` | TypeScript check |

**Safety guard:** the app refuses to start unless Supabase is on localhost (see `00-localhost-guard.jpg`). Vite also loads `.env`, which still holds the 2026 keys. Without `.env.local` the app would otherwise point at the live 2026 database; instead it stops with "Refusing to start", and no request goes out. The seed scripts have the same check.

## The demo state

`npm run seed:demo` runs a realistic season start through the same rules code the app uses:

- **Karting:** Trevor fastest (took the first constructor pick), Christine second, Steve third.
- **Constructor draft:** Trevor McLaren + Williams, Steve Mercedes + Haas, Christine Ferrari + Red Bull.
- **Rounds 1–5 complete**, each replaying a 2026 race from OpenF1 onto the 2027 grid. Sprint weekends were replayed onto sprint weekends: China→Bahrain, Australia→Saudi Arabia, Miami→Australia, Canada→Japan, Japan→China. Ocon's car is replayed as Camara's.
- **Draft order:** each round's order came from the previous round's scores, exactly as the app works it out.
- **Substitute:** in Saudi Arabia, Yuki replaced Lance Stroll after the draft. He scores ×2 for whoever drafted Stroll.
- **Constructor standings:** running totals from the five replayed races (official F1 points, Grand Prix plus sprint), so the props show on the Ledger.
- **Round 6 (Miami):** Steve and Trevor have announced, and Christine hasn't, so the draft board is closed.

## What was built, screen by screen

### Header and settlement banner
"F1 Fantasy **2027**" with the car-front mark, the **I am…** player picker (saved per device), the helmet spoiler toggle, and the "Steve · Trevor · Christine" pill. The banner shows the money leader and what each of the other two owes them head-to-head (decision 7), with all three nets on the right.

![Scoreboard](review-shots/01-scoreboard.jpg)

### Scoreboard
- **Countdown:** the next-race card counts down to lights out and to the draft lock. The five start lights fill as race day nears and pulse on race day.
- **Standing cards:** one per player, showing both constructors with form gauges.
- **Race-by-race table:** one column per player plus a winner column. The wheel-to-wheel icon appears when level totals were decided by the best-finisher tiebreak. Tapping a completed row opens the breakdown.

![Breakdown](review-shots/02-breakdown-yuki-sub.jpg)

### Points breakdown
- **Per driver:** finishing points (boosted ones carry the boost chevrons and show the raw-to-boosted change in a tooltip), a chip for each bonus, and the Stroll shield or Yuki ×2 where they apply.
- **Substitutes:** shown as "Yuki Tsunoda *for Lance Stroll*".
- **Also shown:** the Best Value Pick (kept from 2026) and the race-win line.

![Draft: announcements](review-shots/03-draft-announcements.jpg)

### Draft: active constructors
- **Announcements:** every player's announcement is visible, along with remaining uses (for example "Mercedes 9 left · Haas 9 left").
- **Closed board:** the board stays closed, with a padlock, until all three have announced. The app never picks for anyone.
- **Cap:** a constructor at its cap can't be announced.
- **Acting for someone else:** announcing or picking for another player asks first ("You're picking for Trevor — continue?").

![Draft board](review-shots/04-draft-board.jpg)

### Draft board
- **Order:** 21 picks in snake order (seat table as in brief §4.4). The reason is shown, for example "Trevor picks first: lowest score at Japan".
- **Picks:** locked in one at a time, or two together when a player has back-to-back picks, live, with undo for the last pick.
- **Marks:** the boost chevrons mark a car from the picker's active constructor.
- **Lock:** at `draft_lock_at` the board locks, and missing picks show "Missed — scores 0". Settings can unlock a race.

![Results](review-shots/05-results-entry.jpg)

### Results
- **Live fetch:** **Fetch from OpenF1** finds the 2027 meeting by date. For a race that hasn't happened it says so: "OpenF1 has no classification for Miami Gardens (United States) yet".
- **Replay:** the **Replay 2026 data** button was removed at Steve's request (2026-12-11). Only the demo seed still replays 2026 races.
- **Manual entry:** covers every scoring field: status, position, grid, pole, fastest lap, top speed, most places gained, and on sprint weekends sprint win and sprint pole. It's validated, so it rejects duplicate positions or two poles.
- **No cutoff:** re-fetching or re-entering any race recalculates everything.

![Constructors](review-shots/06-constructors.jpg)

### Constructors
- **Season setup:** karting qualifier with the fastest player's choice, and the resulting orders. This locks once the constructor draft starts.
- **Constructor draft:** two-round snake, exclusive ownership, undo for the last pick.
- **Garage:** all 11 teams with form gauge, tooltip, average, owner, active races left and championship position.
- **Standings entry:** a screen for Constructors' Championship positions and points (running or final), with live Prop 1 and Prop 2 status.

![Ledger](review-shots/07-ledger.jpg)

### Ledger
- **"If the season ended today":** each player's net.
- **Head to head:** each pair's balance, split into race wins, season points, Prop 1 and Prop 2.
- **Component table:** shows where every dollar comes from.
- **Props:** show "awaiting standings" until standings are entered.

![Settings](review-shots/08-settings.jpg)

### Settings
- **Editable amounts:** every value marked as editable in the brief (boost, bonuses, the Stroll and Yuki values, all money amounts). Saving recalculates the whole season: changing the boost from 15% to 20% moved every balance, and changing it back restored them.
- **Active-constructor cap:** shown read-only (decision 5).
- **Calendar:** draft lock and race start (UTC), status (scheduled, complete, cancelled) and the unlock override for each race.
- **Substitutes:** add and remove them per race.
- **Icon key:** opens the in-app legend.

![Icon key](review-shots/09-icon-key.jpg)

### Spoiler shield
Hides the settlement banner, every score, the race table, the breakdown, the ledger, the constructor standings and props, the form gauges (which give away results) and the draft-order reason. Standing cards switch to a fixed player order so the ranking doesn't leak.

![Spoiler shield](review-shots/10-spoiler-shield.jpg)

### Mobile (390px)
Tab labels shrink to icons, cards stack, and wide tables scroll inside their own box. All six tabs were measured at 390px with no page-level sideways scroll.

![Mobile scoreboard](review-shots/11-mobile-scoreboard.jpg) ![Mobile draft](review-shots/12-mobile-draft.jpg)

### Icons
All 2026 emoji are replaced by 35 custom SVG icons plus the form gauge, start lights and flag-icons country flags. No emoji remain in the UI source (checked with a Unicode search). Full map and rules: `docs/ICONS.md`.

![Icon sheet](review-shots/13-icon-sheet.jpg)
![Form gauge](review-shots/14-icon-sheet-form-gauge.jpg)

## Tests and checks

**Unit tests (91 for the app, all passing; the Slack bot's 22 are described above):** `src/rules/*.test.ts`, `src/lib/openf1.test.ts`. They cover every item in brief §8:

- every row of the boosted table, with integer rounding
- Stroll when he finishes, DNFs, is disqualified, doesn't start (with and without a substitute), plus his bonuses
- Yuki as a substitute
- the most-places-gained tie and pit-lane rule
- the race-tie and lowest-tie rules
- the active-constructor cap, including cancelled races and the closed board
- pairwise money, including the worked example (+$305 / +$50 / −$355)
- the Prop 2 $25 tie

Extra tests check that the seed's settings match the code's defaults, and that the 2026 replay data maps onto the 2027 grid.

**Manual checklist (brief §8), done locally in the browser:**

1. `npm run dev` starts, and a fresh load logs no console errors. The only errors I saw came from deliberately fetching a future race from OpenF1 (404) and its rate limit (429), both handled.
2. All six tabs render on desktop and at 390px.
3. The full flow works:
   - from an empty season (`seed:clean`): karting, then the constructor draft (six picks, with "picking for…" prompts), then announcements, then the Round 1 board opening in karting order
   - weekly picks
   - the lock: moving Miami's lock into the past locked the board and the database refused the next pick; Unlock in Settings reopened it
   - manual results entry and validation
   - replayed fetch and live fetch
   - breakdown and ledger
   - realtime: changes made outside the page appeared without a reload
4. The spoiler shield hides every score and the ledger.
5. The icon sheet shows every icon at 16, 20, 24 and 32px, and no emoji remain.

**Database guards**, tested by writing straight to the local API the way the app does:
- an out-of-turn pick is refused ("Pick 2 belongs to another player")
- a pick before all three announce is refused ("board is closed")
- an announcement change after the board opens is refused ("announcements are frozen")
- a pick after the lock is refused ("draft locked at …")

## Change after review (2026-12-11)

At Steve's request, the **Constructors** and **Settings** tabs are hidden from the tab bar, which now shows Scoreboard, Draft, Results and Ledger. Their screens are still in the code (`hidden: true` in `src/ui/Shell.jsx`) and come back by flipping that flag. The walkthrough below describes them as built.

**Organiser view:** to reach them, open the app with `?organiser` on the address (locally http://localhost:5173/?organiser). That device then shows all six tabs, with an **Organiser · exit** chip in the header. The setting survives reloads; click the chip, or open `?organiser=off`, to hide them again. The flag is cleared from the address bar straight away so the link isn't passed on by accident.

This hides the tabs; it isn't a password. Anyone who knows the link can open organiser view. That's fine for the local prototype, and it belongs with open question 1 (access) before hosting.

## Commissioner start (2026-12-11)

Each race's draft is closed until Steve starts it, with **Start draft** on the Draft tab (visible to everyone, works only for Steve) or `/draft start` in Slack. The rule is in `docs/2027-decisions.md`. Checked: the local database refuses an announcement and a pick on an unstarted race, and the button as Trevor (greyed out) and as Steve (starts it). `/draft start` has only been run in unit tests.

## Slack draft bot (2026-12-11)

At Steve's request the weekly draft can also run in Slack: announcements and picks by private message, with one board card in the channel. Setup, use and limits are in `docs/slack-draft.md`.

Checked so far:

- 22 unit tests, including a full 21-pick draft, the lock, website undo, a double click, the constructor cap, restarts and Slack errors. Every message is checked against Block Kit's size limits.
- One full 21-pick Miami draft through the real Slack library over Socket Mode, against a **fake Slack server** on this Mac and the local database, with one pick entered from outside Slack. The Miami data was restored afterwards.
- **Not checked yet:** a real Slack workspace. That needs the app created and its tokens added, which only Steve can do.

## Departures from the brief, and why

1. **Look:** the 2026 code's colours and fonts (`rgb(11,11,11)`, `rgb(225,6,0)`, Titillium Web / Orbitron / Montserrat) rather than the brief's `#0a0a0f` / `#E8002D` / DM Sans (decision 8). Christine's seat colour is cyan.
2. **No SQL scoring views** (decision 11). All scoring and money live in `src/rules/` and the UI calls it, so there is nothing in SQL to keep in step.
3. **No 2027 edge function.** OpenF1 allows browser requests, so the Results tab fetches directly and parses with `src/lib/openf1.ts`. That parser is shared with the replay fixtures and the demo seed, and can move into an edge function when the app is hosted and needs a cron. The 2026 functions are untouched; the local edge runtime is switched off.
4. **Data model changes from §7's suggested shape:**
   - **Result status:** `race_results.status` (finished, dnf, dsq, dns) replaces the `classified`/`dsq`/`dns` booleans, so the three can't contradict each other.
   - **Computed bonuses:** top speed and most places gained were worked out by the scoring code at first. Since 2026-12-11, at Steve's request, both are tick boxes; a fetch from OpenF1 ticks them for you.
   - **New `draft_orders` table:** fixes the pick order when the board opens (decision 12).
   - **New columns:**
     - `races`: `draft_unlocked`, `openf1_meeting_key`, `replay_meeting_key`, `results_source`
     - `drivers`: `scoring_rule` (Stroll, Yuki) and `number`
     - `race_driver_overrides`: `replaces_driver_id` (who the substitute replaces)
     - `players`: `seat` (fixes colours)
5. **Picks are made one at a time** rather than filled in and saved as a batch. That suits a live three-way draft, and the database checks each pick belongs to the right player.
6. **The spoiler shield also hides** form gauges, draft-order reasons, constructor standings and the standings order, because each of those gives results away. Who picks first is still shown, and that alone hints at who lost.
7. **Form gauges lighten dark team colours** (Cadillac, Williams, Ferrari) so they're visible on the dark background. The 2026 colours are unchanged everywhere else.
8. **Pit-lane starts:** OpenF1 has no field for them, and its grid sometimes lists such a driver mid-field (Verstappen 16th at São Paulo 2025). They only matter for most places gained, so check that tick after a fetch. The Pit column was removed when that became a tick box.
9. **Access:** with no login, the database lets anyone with the local key read and write. That's fine on localhost, but needs a decision before hosting (see open questions).
10. **Slack:** the draft can run in Slack (added at Steve's request; decision 10). Results aren't posted, and no message has been sent to a real workspace.

## Open questions

1. **Hosting and access.** Before any deploy, how should players get in? Options: keep it open behind an unguessable URL, a shared passcode, or Supabase email links per player. Today anyone with the URL could change results.
2. **Constructor standings.** They're entered by hand (running or final). Is that OK, or should the app try to fetch them?
3. **Auto-fetch.** 2026 fetched results on a Sunday-night cron. Do you want that for 2027 once it's hosted (an edge function plus pg_cron), or is the button enough?
4. **Calendar checks:** Jeddah's race time on formula1.com is 21:00 local (later than usual), and round 15 is assumed to be Madrid. Both can be changed on Settings if they move.
5. **Seat colours:** Steve red and Trevor orange as in 2026, Christine cyan. Happy with that?

## Branch and deployment

- The first commit adds `vercel.json` with `git.deploymentEnabled["season-2027"] = false`.
- Branch `season-2027` is pushed to GitHub. Vercel deployment check: see the end of this file.
- **Later, when you approve:** create a new Vercel project for 2027 with `season-2027` as its production branch, and remove the `deploymentEnabled` entry then. The 2026 site stays at f1drafttracker.vercel.app as an archive.

### Vercel deployment check (2026-12-11, after the push)

I checked with the Vercel connector (read-only), because the Vercel CLI isn't installed. It lists **no deployments for branch `season-2027`**. The newest deployment on the account is the existing 2026 production build of `main` (merge of PR #8), from before this branch existed. Nothing was created, changed or deleted on Vercel.
