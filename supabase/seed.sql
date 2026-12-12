-- ============================================================
-- F1 Draft Tracker 2027 — base seed (runs on `supabase db reset`)
-- Players, constructors, the grid, the calendar and default settings.
-- The demo state (karting, constructor draft, five replayed rounds) is
-- separate: `npm run seed:demo` / `npm run seed:clean`.
-- ============================================================

insert into players (name, seat, is_commissioner) values
  ('Steve', 0, true), ('Trevor', 1, false), ('Christine', 2, false);

-- Team colours carried over from the 2026 app (no logos: trademarks).
insert into constructors (name, color) values
  ('Mercedes',     'rgb(44,95,28)'),
  ('Ferrari',      'rgb(113,3,0)'),
  ('Red Bull',     'rgb(64,71,255)'),
  ('McLaren',      'rgb(227,97,0)'),
  ('Racing Bulls', 'rgb(128,133,255)'),
  ('Alpine',       'rgb(119,44,79)'),
  ('Haas',         'rgb(170,171,177)'),
  ('Audi',         'rgb(88,189,55)'),
  ('Williams',     'rgb(0,5,128)'),
  ('Aston Martin', 'rgb(29,114,47)'),
  ('Cadillac',     'rgb(0,3,64)');

insert into drivers (name, constructor_id, number, active, is_substitute, scoring_rule)
select d.name, c.id, d.number, d.active, d.is_sub, d.rule
from (values
  ('Kimi Antonelli',    'Mercedes',     12,   true,  false, null),
  ('George Russell',    'Mercedes',     63,   true,  false, null),
  ('Lewis Hamilton',    'Ferrari',      44,   true,  false, null),
  ('Charles Leclerc',   'Ferrari',      16,   true,  false, null),
  ('Max Verstappen',    'Red Bull',     3,    true,  false, null),
  ('Isack Hadjar',      'Red Bull',     6,    true,  false, null),
  ('Lando Norris',      'McLaren',      1,    true,  false, null),
  ('Oscar Piastri',     'McLaren',      81,   true,  false, null),
  ('Liam Lawson',       'Racing Bulls', 30,   true,  false, null),
  ('Arvid Lindblad',    'Racing Bulls', 41,   true,  false, null),
  ('Pierre Gasly',      'Alpine',       10,   true,  false, null),
  ('Franco Colapinto',  'Alpine',       43,   true,  false, null),
  ('Ollie Bearman',     'Haas',         87,   true,  false, null),
  ('Rafael Camara',     'Haas',         null, true,  false, null),
  ('Nico Hulkenberg',   'Audi',         27,   true,  false, null),
  ('Gabriel Bortoleto', 'Audi',         5,    true,  false, null),
  ('Carlos Sainz',      'Williams',     55,   true,  false, null),
  ('Alex Albon',        'Williams',     23,   true,  false, null),
  ('Fernando Alonso',   'Aston Martin', 14,   true,  false, null),
  ('Lance Stroll',      'Aston Martin', 18,   true,  false, 'stroll'),
  ('Sergio Perez',      'Cadillac',     11,   true,  false, null),
  ('Valtteri Bottas',   'Cadillac',     77,   true,  false, null),
  -- Inactive substitute with no race seat (brief §4.1.2)
  ('Yuki Tsunoda',      null,           22,   false, true,  'double_sub')
) as d(name, team, number, active, is_sub, rule)
left join constructors c on c.name = d.team;

-- 2027 calendar, confirmed by Steve 2026-12-11 from formula1.com race pages.
-- All times UTC. draft_lock_at = first qualifying session of the weekend
-- (Sprint Qualifying on sprint weekends).
insert into races (round, name, country_code, has_sprint, draft_lock_at, race_at) values
  (1,  'Bahrain',       'BH', true,  '2027-03-12 15:30Z', '2027-03-14 15:00Z'),
  (2,  'Saudi Arabia',  'SA', false, '2027-03-20 17:00Z', '2027-03-21 18:00Z'),
  (3,  'Australia',     'AU', true,  '2027-04-02 05:30Z', '2027-04-04 05:00Z'),
  (4,  'Japan',         'JP', true,  '2027-04-09 06:30Z', '2027-04-11 06:00Z'),
  (5,  'China',         'CN', false, '2027-04-17 08:00Z', '2027-04-18 07:00Z'),
  (6,  'Miami',         'US', false, '2027-05-01 20:00Z', '2027-05-02 20:00Z'),
  (7,  'Canada',        'CA', true,  '2027-05-21 20:30Z', '2027-05-23 19:00Z'),
  (8,  'Monaco',        'MC', true,  '2027-06-04 14:30Z', '2027-06-06 13:00Z'),
  (9,  'Portugal',      'PT', false, '2027-06-19 15:00Z', '2027-06-20 14:00Z'),
  (10, 'Great Britain', 'GB', true,  '2027-07-02 15:30Z', '2027-07-04 14:00Z'),
  (11, 'Austria',       'AT', false, '2027-07-10 14:00Z', '2027-07-11 13:00Z'),
  (12, 'Belgium',       'BE', false, '2027-07-24 14:00Z', '2027-07-25 13:00Z'),
  (13, 'Hungary',       'HU', false, '2027-07-31 14:00Z', '2027-08-01 13:00Z'),
  (14, 'Italy',         'IT', true,  '2027-09-03 14:30Z', '2027-09-05 13:00Z'),
  (15, 'Madrid',        'ES', false, '2027-09-11 14:00Z', '2027-09-12 13:00Z'),
  (16, 'Azerbaijan',    'AZ', false, '2027-09-25 12:00Z', '2027-09-26 11:00Z'),
  (17, 'Turkey',        'TR', false, '2027-10-02 13:00Z', '2027-10-03 12:00Z'),
  (18, 'Singapore',     'SG', false, '2027-10-09 13:00Z', '2027-10-10 12:00Z'),
  (19, 'United States', 'US', false, '2027-10-23 21:00Z', '2027-10-24 20:00Z'),
  (20, 'Mexico',        'MX', false, '2027-10-30 21:00Z', '2027-10-31 20:00Z'),
  (21, 'São Paulo',     'BR', true,  '2027-11-05 18:30Z', '2027-11-07 17:00Z'),
  (22, 'Las Vegas',     'US', false, '2027-11-20 04:00Z', '2027-11-21 04:00Z'),
  (23, 'Qatar',         'QA', true,  '2027-12-03 17:30Z', '2027-12-05 16:00Z'),
  (24, 'Abu Dhabi',     'AE', true,  '2027-12-10 13:30Z', '2027-12-12 13:00Z');

-- Defaults for every ⚙️ value (src/rules/settings.ts mirrors these).
insert into settings (key, value) values
  ('boost_pct', '15'),
  ('bonus_pole', '5'),
  ('bonus_fastest_lap', '3'),
  ('bonus_top_speed', '2'),
  ('bonus_most_places_gained', '2'),
  ('bonus_sprint_win', '5'),
  ('bonus_sprint_pole', '3'),
  ('stroll_finished_points', '6'),
  ('stroll_dnf_points', '-3'),
  ('double_sub_multiplier', '2'),
  ('money_race_win', '10'),
  ('money_per_point', '1'),
  ('money_prop1', '50'),
  ('money_prop2', '50'),
  ('money_prop2_tie', '25');
