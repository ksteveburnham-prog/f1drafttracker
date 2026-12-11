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
10. **No Slack** post at the end.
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

## Calendar

Confirmed by Steve on 2026-12-11: 24 rounds, 10 sprints, times taken from formula1.com race pages (UTC). See `supabase/seed.sql`.
