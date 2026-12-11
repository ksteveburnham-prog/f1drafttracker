-- ============================================================
-- F1 Draft Tracker 2027 — local schema (brief §7)
-- Runs on the LOCAL Supabase stack only. Never apply to the 2026 project.
--
-- No scoring lives in SQL: every score and dollar is calculated by
-- src/rules/ (decision 11). The database stores facts and guards the
-- draft lock and pick order.
-- ============================================================

create extension if not exists "uuid-ossp";

-- ── People and teams ─────────────────────────────────────────
create table players (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null unique,
  seat        int  not null unique check (seat between 0 and 2), -- fixes each player's colour
  created_at  timestamptz not null default now()
);

create table constructors (
  id     uuid primary key default uuid_generate_v4(),
  name   text not null unique,
  color  text not null
);

-- Constructor draft: each player owns two, exclusively, all season.
create table player_constructors (
  player_id       uuid not null references players(id) on delete cascade,
  constructor_id  uuid not null unique references constructors(id) on delete cascade,
  pick_no         int  not null unique check (pick_no between 1 and 6),
  primary key (player_id, constructor_id)
);

create table karting_results (
  player_id  uuid primary key references players(id) on delete cascade,
  rank       int  not null unique check (rank between 1 and 3)
);

create table drivers (
  id              uuid primary key default uuid_generate_v4(),
  name            text not null unique,
  constructor_id  uuid references constructors(id),          -- null for a seatless substitute
  number          int,
  active          boolean not null default true,              -- has a race seat
  is_substitute   boolean not null default false,
  scoring_rule    text check (scoring_rule in ('stroll', 'double_sub'))
);

-- ── Calendar ─────────────────────────────────────────────────
create table races (
  id                  uuid primary key default uuid_generate_v4(),
  round               int  not null unique,
  name                text not null,
  country_code        char(2) not null,                       -- ISO 3166-1 alpha-2, for the flag
  race_at             timestamptz not null,
  draft_lock_at       timestamptz not null,                   -- first qualifying session of the weekend
  has_sprint          boolean not null default false,
  status              text not null default 'scheduled' check (status in ('scheduled', 'complete', 'cancelled')),
  draft_unlocked      boolean not null default false,         -- Settings override for a missed lock
  openf1_meeting_key  int,                                    -- live 2027 fetch; looked up by date when null
  replay_meeting_key  int,                                    -- demo: replay this 2026 meeting instead
  results_source      text check (results_source in ('openf1', 'replay', 'manual')),
  results_updated_at  timestamptz
);

-- Per-race driver exceptions (2026 pattern). A substitute row names the
-- driver he replaces; constructor_id/active null = fall back to drivers.
create table race_driver_overrides (
  id                  uuid primary key default uuid_generate_v4(),
  race_id             uuid not null references races(id) on delete cascade,
  driver_id           uuid not null references drivers(id) on delete cascade,
  constructor_id      uuid references constructors(id),
  active              boolean,
  replaces_driver_id  uuid references drivers(id) on delete cascade,
  unique (race_id, driver_id),
  unique (race_id, replaces_driver_id),
  check (replaces_driver_id is null or replaces_driver_id <> driver_id)
);

-- ── Weekly draft ─────────────────────────────────────────────
create table active_constructor_declarations (
  race_id         uuid not null references races(id) on delete cascade,
  player_id       uuid not null references players(id) on delete cascade,
  constructor_id  uuid not null references constructors(id),
  declared_at     timestamptz not null default now(),
  primary key (race_id, player_id)
);

-- Pick order, fixed when the board opens (decision 12).
create table draft_orders (
  race_id           uuid primary key references races(id) on delete cascade,
  first_player_id   uuid not null references players(id),
  second_player_id  uuid not null references players(id),
  third_player_id   uuid not null references players(id),
  reason            jsonb not null,
  set_at            timestamptz not null default now()
);

create table drafts (
  id          uuid primary key default uuid_generate_v4(),
  race_id     uuid not null references races(id) on delete cascade,
  player_id   uuid not null references players(id) on delete cascade,
  driver_id   uuid not null references drivers(id) on delete cascade,
  pick_no     int  not null check (pick_no between 1 and 21),
  created_at  timestamptz not null default now(),
  unique (race_id, driver_id),
  unique (race_id, pick_no)
);

-- ── Results ──────────────────────────────────────────────────
create table race_results (
  race_id          uuid not null references races(id) on delete cascade,
  driver_id        uuid not null references drivers(id) on delete cascade,
  status           text not null check (status in ('finished', 'dnf', 'dsq', 'dns')), -- finished = took the flag
  finish_position  int  check (finish_position between 1 and 22),
  grid_position    int  check (grid_position between 1 and 22),
  pit_lane_start   boolean not null default false,
  pole             boolean not null default false,
  fastest_lap      boolean not null default false,
  top_speed_kph    numeric(5,1),
  sprint_win       boolean not null default false,
  sprint_pole      boolean not null default false,
  updated_at       timestamptz not null default now(),
  primary key (race_id, driver_id),
  check (status <> 'finished' or finish_position is not null)
);

create table constructor_standings (
  constructor_id  uuid primary key references constructors(id) on delete cascade,
  position        int not null check (position between 1 and 11),
  points          numeric(6,1) not null default 0,
  is_final        boolean not null default false,
  updated_at      timestamptz not null default now()
);

create table settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- ── Guards ───────────────────────────────────────────────────

-- Picks: board open (all three announced), before the lock (or unlocked),
-- and the right player for the pick slot once the order is fixed.
create or replace function guard_draft_pick() returns trigger language plpgsql as $$
declare
  r          races%rowtype;
  o          draft_orders%rowtype;
  announced  int;
  seat       int;
  rnd        int;
  idx        int;
  expected   uuid;
begin
  -- The seed scripts run with the service role and may rewrite history.
  if coalesce(auth.role(), '') = 'service_role' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    select * into r from races where id = old.race_id;
  else
    select * into r from races where id = new.race_id;
  end if;

  if now() >= r.draft_lock_at and not r.draft_unlocked then
    raise exception 'The % draft locked at %', r.name, r.draft_lock_at using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;

  select count(*) into announced from active_constructor_declarations where race_id = new.race_id;
  if announced < 3 then
    raise exception 'The % draft board is closed until all three players announce their active constructor', r.name
      using errcode = 'P0001';
  end if;

  select * into o from draft_orders where race_id = new.race_id;
  if found then
    rnd := (new.pick_no - 1) / 3;
    idx := (new.pick_no - 1) % 3;
    seat := case when rnd % 2 = 0 then idx else 2 - idx end;
    expected := case seat when 0 then o.first_player_id when 1 then o.second_player_id else o.third_player_id end;
    if new.player_id <> expected then
      raise exception 'Pick % belongs to another player', new.pick_no using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create trigger drafts_guard before insert or update or delete on drafts
  for each row execute function guard_draft_pick();

-- Announcements: before the lock, and frozen once the board has opened
-- (all three in), unless the race is unlocked on Settings (decision 4).
create or replace function guard_declaration() returns trigger language plpgsql as $$
declare
  r          races%rowtype;
  rid        uuid := coalesce(new.race_id, old.race_id);
  announced  int;
begin
  if coalesce(auth.role(), '') = 'service_role' then return coalesce(new, old); end if;
  select * into r from races where id = rid;
  if r.draft_unlocked then return coalesce(new, old); end if;
  if now() >= r.draft_lock_at then
    raise exception 'Announcements for % closed at %', r.name, r.draft_lock_at using errcode = 'P0001';
  end if;
  select count(*) into announced from active_constructor_declarations where race_id = rid;
  if announced >= 3 then
    raise exception 'The % draft board is open, so announcements are frozen', r.name using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

create trigger declarations_guard before insert or update or delete on active_constructor_declarations
  for each row execute function guard_declaration();

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger race_results_touch before update on race_results for each row execute function touch_updated_at();
create trigger standings_touch    before update on constructor_standings for each row execute function touch_updated_at();
create trigger settings_touch     before update on settings for each row execute function touch_updated_at();

-- ── Access (local prototype) ─────────────────────────────────
-- There is no login in 2027 (brief §3 "Player picker"): the anon key reads
-- and writes everything. Fine on localhost; revisit before any hosting.
do $$
declare t text;
begin
  foreach t in array array[
    'players', 'constructors', 'player_constructors', 'karting_results', 'drivers', 'races',
    'race_driver_overrides', 'active_constructor_declarations', 'draft_orders', 'drafts',
    'race_results', 'constructor_standings', 'settings'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "local_prototype_all" on %I for all to anon, authenticated using (true) with check (true)', t);
    execute format('alter publication supabase_realtime add table %I', t);
  end loop;
end $$;
