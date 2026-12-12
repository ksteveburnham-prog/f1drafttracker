-- ============================================================
-- Slack draft bot (slack/). Local stack only, like the rest of 2027.
--
-- Only the bot reads these tables, with the service key. They have RLS on
-- and no policies, so the web app's anon key can't see Slack IDs. The bot
-- writes picks and announcements with the anon key, so the same guards
-- apply to Slack as to the website.
-- ============================================================

-- Which Slack account belongs to which player (/draft join).
create table slack_links (
  player_id      uuid primary key references players(id) on delete cascade,
  slack_user_id  text not null unique,
  linked_at      timestamptz not null default now()
);

-- Every Slack message the bot keeps up to date, so it can carry on after a
-- restart. One per race and key: 'board', 'announce:<player>', 'pick:<n>'.
create table slack_messages (
  race_id     uuid not null references races(id) on delete cascade,
  key         text not null,
  channel     text not null,
  ts          text not null,
  is_prompt   boolean not null default false,  -- currently asking for an answer
  content     text not null,                   -- hash of what was last sent, to skip no-op edits
  updated_at  timestamptz not null default now(),
  primary key (race_id, key)
);

alter table slack_links    enable row level security;
alter table slack_messages enable row level security;
revoke all on slack_links, slack_messages from anon, authenticated;
grant all on slack_links, slack_messages to service_role;
