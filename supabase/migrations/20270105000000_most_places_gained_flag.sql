-- Most places gained is now a yes/no on one result per race, ticked by a
-- fetch and open to correction by hand. Backfilled with the same rule the
-- app used: finishers only, a gain of at least one, ties to the lower starter.
alter table race_results add column most_places_gained boolean not null default false;

update race_results r set most_places_gained = true
from (
  select distinct on (race_id) race_id, driver_id
  from (select *, case when pit_lane_start then 22 else grid_position end as started from race_results) x
  where status = 'finished' and started - finish_position >= 1
  order by race_id, started - finish_position desc, started desc
) w
where r.race_id = w.race_id and r.driver_id = w.driver_id;

create unique index one_most_places_gained on race_results (race_id) where most_places_gained;

comment on column race_results.pit_lane_start is 'No longer on the form: it only fed most places gained, which is now its own flag.';
