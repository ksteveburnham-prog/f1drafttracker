-- ============================================================
-- Sign-in. Anyone can look; only the three players can change anything, and
-- only the commissioner can start a draft. Players sign in with an emailed
-- link (Supabase Auth).
--
-- Email addresses live in player_logins, which the website can't read. Add
-- them by hand per database; never commit them. Steps: docs/hosting.md
-- ============================================================

create table player_logins (
  player_id  uuid primary key references players(id) on delete cascade,
  email      text not null unique check (email = lower(email))
);
alter table player_logins enable row level security;
revoke all on player_logins from anon, authenticated;
grant all on player_logins to service_role;

-- The player the caller is signed in as, or null. Reads the account itself,
-- not the token, and only counts a confirmed address.
create or replace function my_player_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select l.player_id
  from auth.users u
  join public.player_logins l on l.email = lower(u.email)
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null
$$;

-- ── Who can do what ──────────────────────────────────────────
-- Everyone reads. Players write the tables the app writes; players,
-- constructors and drivers are read-only, so nobody can make themselves
-- commissioner.
do $$
declare
  t text;
  all_tables text[] := array[
    'players', 'constructors', 'player_constructors', 'karting_results', 'drivers', 'races',
    'race_driver_overrides', 'active_constructor_declarations', 'draft_orders', 'drafts',
    'race_results', 'constructor_standings', 'settings'];
  player_tables text[] := array[
    'player_constructors', 'karting_results', 'race_driver_overrides', 'active_constructor_declarations',
    'draft_orders', 'drafts', 'race_results', 'constructor_standings', 'settings'];
begin
  foreach t in array all_tables loop
    execute format('drop policy "local_prototype_all" on %I', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to anon, authenticated', t);
    execute format('grant all on %I to service_role', t);
    execute format('create policy "anyone reads" on %I for select to anon, authenticated using (true)', t);
  end loop;
  foreach t in array player_tables loop
    execute format('grant insert, update, delete on %I to authenticated', t);
    execute format('create policy "players insert" on %I for insert to authenticated with check ((select my_player_id()) is not null)', t);
    execute format('create policy "players update" on %I for update to authenticated using ((select my_player_id()) is not null) with check ((select my_player_id()) is not null)', t);
    execute format('create policy "players delete" on %I for delete to authenticated using ((select my_player_id()) is not null)', t);
  end loop;
end $$;

-- The calendar can be edited, not added to or removed from.
grant update on races to authenticated;
create policy "players update" on races for update to authenticated
  using ((select my_player_id()) is not null) with check ((select my_player_id()) is not null);

create or replace function guard_draft_start() returns trigger language plpgsql as $$
begin
  if new.draft_started_at is distinct from old.draft_started_at
     and coalesce(auth.role(), '') in ('anon', 'authenticated')
     and not exists (select 1 from players where id = my_player_id() and is_commissioner) then
    raise exception 'Only the commissioner can start the draft' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger races_draft_start before update on races
  for each row execute function guard_draft_start();

-- ── Guards and the Slack bot ─────────────────────────────────
-- The service key skips the draft guards so the seed scripts can rewrite
-- history. The bot now uses that key too (signed-out writes are refused), so
-- it sends this header to keep the guards on for Slack picks.
create or replace function guards_off() returns boolean language sql stable as $$
  select coalesce(auth.role(), '') = 'service_role'
     and coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-draft-guards', '') <> 'on'
$$;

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
  if guards_off() then return coalesce(new, old); end if;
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

create or replace function guard_declaration() returns trigger language plpgsql as $$
declare
  r          races%rowtype;
  rid        uuid := coalesce(new.race_id, old.race_id);
  announced  int;
begin
  if guards_off() then return coalesce(new, old); end if;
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

create or replace function guard_draft_started() returns trigger language plpgsql as $$
declare r races%rowtype;
begin
  if guards_off() then return new; end if;
  select * into r from races where id = new.race_id;
  if r.draft_started_at is null then
    raise exception 'The commissioner hasn''t started the % draft yet', r.name using errcode = 'P0001';
  end if;
  return new;
end $$;
