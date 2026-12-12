-- ============================================================
-- A race's draft stays closed until the commissioner starts it: no
-- announcements and no picks before that, from the website or Slack.
-- The qualifying lock is unchanged and still ends the draft.
-- ============================================================

alter table players add column is_commissioner boolean not null default false;
create unique index one_commissioner on players (is_commissioner) where is_commissioner;
update players set is_commissioner = true where name = 'Steve';

alter table races add column draft_started_at timestamptz; -- null = not started

-- Drafts already under way count as started.
update races set draft_started_at = now()
  where id in (select race_id from active_constructor_declarations union select race_id from drafts);

-- Runs before the lock guards (triggers fire in name order). "Unlock" in
-- Settings lifts the lock, not this.
create or replace function guard_draft_started() returns trigger language plpgsql as $$
declare r races%rowtype;
begin
  if coalesce(auth.role(), '') = 'service_role' then return new; end if;
  select * into r from races where id = new.race_id;
  if r.draft_started_at is null then
    raise exception 'The commissioner hasn''t started the % draft yet', r.name using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger a_draft_started before insert or update on drafts
  for each row execute function guard_draft_started();
create trigger a_draft_started before insert or update on active_constructor_declarations
  for each row execute function guard_draft_started();
