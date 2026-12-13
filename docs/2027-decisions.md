# 2027 build: Steve's decisions (Section 1 answers)

Recorded 2026-12-11. These settle the open points in `docs/2027-build-brief.md`. The rules module (`src/rules/`) and its tests implement them.

## Rules

1. **DNF** means the driver did not finish the race (no chequered flag), even if F1 classifies him on distance. A lapped car that takes the flag has finished. "Classified" in the brief means "finished". A DNF scores 0, Stroll scores −3, the form gauge counts a DNF as 22nd, and the "lowest-finishing driver" tiebreak only looks at finishers.
   - Default (no objection raised): if F1 lists a retired car ahead of a lapped finisher, finishers keep their official position and don't move up.
2. **Stroll doesn't start and has no substitute:** −3, the same as a DNF.
3. **Substitutes:** a substitute entered before the draft lock replaces the regular driver in the draft pool. If the regular driver was already drafted (or the substitute arrives after the lock), the substitute scores for whoever drafted the regular driver.
4. **Draft lock** is hard at `draft_lock_at`. Missing picks score 0. Settings has an "unlock this race" override. Active-constructor announcements freeze once the draft board opens.
5. **Active-constructor cap** = ceil(non-cancelled races ÷ 2), calculated and shown read-only on Settings. There is no requirement to keep the two constructors balanced mid-season.
6. **Level race totals** are settled by the best Sunday finisher; the Winner column shows the wheel-to-wheel icon when that tiebreak decided it.

## Money

7. **Settlement banner** shows the money leader and what each of the other two owes them (head-to-head balances). The Ledger tab shows the full pairwise table and each player's net.

## Brief vs code

8. Keep the 2026 look from the code (`rgb(11,11,11)` background, `rgb(225,6,0)` red, Titillium Web / Orbitron / Montserrat), not the brief's `#0a0a0f` / `#E8002D` / DM Sans.
9. Keep **Best Value Pick** with a new icon. Sprint badge = lightning bolt, locked = padlock, save button = no icon.
10. **No Slack** post at the end. *Changed 2026-12-11:* Steve asked for the weekly draft to run in Slack, so the draft bot (`slack/`, see "Slack draft" below) is an exception to brief §3.11. Results still don't go to Slack, and the 2026 function is untouched.
11. **No scoring SQL views.** All scoring and money rules live in `src/rules/`, used by the UI.
12. **Draft order** is fixed when the draft opens; a later results change does not redo a draft.

## Small defaults (accepted)

- Three-way Prop 2 tie: nobody pays.
- Unfinished drivers can still win fastest lap and top speed; only most-places-gained excludes them.
- Changing a setting recalculates the whole season.
- Lowest-score tie where neither player has a finisher: the slower karting player picks first.
- Most places gained needs a gain of at least one place; a tie goes to the driver who started lower.
- Delete the unused `src/components/*.jsx` on this branch.
- The app refuses to start unless Supabase is on localhost.

## Slack draft (2026-12-11)

Steve approved the mockup: a channel card everyone sees, and a private message with a driver list for whoever is on the clock. Defaults I chose while building it, open to change:

- Nothing is posted on a schedule, and there are no reminders.
- Each player links their own Slack account once with `/draft join`.
- An announcement or pick made in Slack is final there; undo stays on the website.
- Slack and the website can be mixed freely within one draft.
- The bot only records clicks. A missed lock still scores 0.

## Starting a draft (2026-12-11)

Steve's rule: each race stays closed until the commissioner starts it, with `/draft start` in Slack or a **Start draft** button on the website that everyone can see.

- Steve is the commissioner (`players.is_commissioner`). Others see the button greyed out.
- Before the start, the database refuses announcements and picks. Starting opens announcements; picks still open once all three are in.
- The qualifying lock (decision 4) still ends the draft.
- Default I chose: only the next race can be started, because its pick order comes from the last result.

## Back-to-back picks (2026-12-11)

Steve's rule: when the snake gives a player two picks in a row (3-4, 6-7, 9-10…), they can make both at once, in Slack or on the website. Default I chose: the second is optional, so they can lock in just the first. Both are saved together or neither is.

## Calendar

Confirmed by Steve on 2026-12-11: 24 rounds, 10 sprints, times taken from formula1.com race pages (UTC). See `supabase/seed.sql`.

## Going live (2026-12-12)

Steve approved publishing 2027. He chose to:

- **Database:** pause the finished 2026 project to make room on the free plan, after a backup.
- **Access:** email sign-in for the three players. Anyone with the link can look. Players can still enter a pick for each other, after a confirmation.
- **Slack bot:** always-on hosting.
