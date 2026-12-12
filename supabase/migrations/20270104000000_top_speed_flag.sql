-- Top speed is now a yes/no on each result, like pole and fastest lap, so it
-- can be ticked on manual entry. Drivers who tie are all ticked.
alter table race_results add column top_speed boolean not null default false;

update race_results r set top_speed = true
  where r.top_speed_kph is not null
    and r.top_speed_kph = (select max(x.top_speed_kph) from race_results x where x.race_id = r.race_id);

comment on column race_results.top_speed_kph is 'Old speed-trap readings. No longer read or written; see top_speed.';
