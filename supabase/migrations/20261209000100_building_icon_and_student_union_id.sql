-- Batch 8: one source of truth for building data.
--
-- 1. buildings.icon names the picture shown next to a building, so the app no
--    longer keeps its own list of icons by building id. The allowed names
--    match buildingIconNames in src/data/buildings.ts.
-- 2. The Student Union's id was a leftover 'science-annex'. Rename it to
--    'student-union'. The foreign keys that point at buildings.id now cascade
--    updates, so the rename (and any future one) carries over to entrances
--    and correction reports.

alter table public.buildings
  add column if not exists icon text not null default 'building';

alter table public.buildings drop constraint if exists buildings_icon_is_known;
alter table public.buildings add constraint buildings_icon_is_known check (
  icon in ('building', 'library', 'arts', 'students', 'science', 'health',
           'dining', 'theater', 'residence', 'athletics', 'services')
);

update public.buildings as b set icon = v.icon
from (values
  ('north-library', 'library'),
  ('arts-hall', 'arts'),
  ('science-annex', 'students'),
  ('student-union', 'students'),
  ('science-center', 'science'),
  ('health-center', 'health'),
  ('cedar-commons', 'dining'),
  ('west-auditorium', 'theater'),
  ('east-residence', 'residence'),
  ('athletics-pavilion', 'athletics'),
  ('student-services', 'services')
) as v(id, icon)
where b.id = v.id;

-- Let a building id change carry over to the rows that point at it.
alter table public.entrances drop constraint entrances_building_id_fkey;
alter table public.entrances add constraint entrances_building_id_fkey
  foreign key (building_id) references public.buildings(id)
  on update cascade on delete cascade;

alter table public.correction_reports drop constraint correction_reports_building_id_fkey;
alter table public.correction_reports add constraint correction_reports_building_id_fkey
  foreign key (building_id) references public.buildings(id)
  on update cascade on delete cascade;

alter table public.correction_reports drop constraint correction_entrance_matches_building;
alter table public.correction_reports add constraint correction_entrance_matches_building
  foreign key (entrance_id, building_id) references public.entrances(id, building_id)
  on update cascade on delete cascade;

update public.buildings set id = 'student-union' where id = 'science-annex';
