-- Building icons and ids (Batch 8).
-- Runs inside a transaction that is rolled back, so it leaves no data behind.
begin;
select plan(6);

select is(
  (select icon from public.buildings where id = 'north-library'), 'library',
  'each building names its icon in the database');
select is(
  (select count(*)::int from public.buildings where id = 'science-annex'), 0,
  'the old science-annex id is gone');
select is(
  (select building_id from public.entrances where id = 'student-union-main'), 'student-union',
  'the Student Union entrance points at student-union');
select throws_ok(
  $$update public.buildings set icon = 'rocket' where id = 'north-library'$$,
  '23514', null, 'an unknown icon name is refused');

-- Renaming a building carries over to its entrances and reports.
alter table public.correction_reports disable trigger prepare_correction_report;
insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message)
values ('arts-hall', 'arts-hall-main', 'ramp', 'Ramp', 'yes', 'There is a ramp');
alter table public.correction_reports enable trigger prepare_correction_report;
update public.buildings set id = 'arts-centre' where id = 'arts-hall';

select is(
  (select building_id from public.entrances where id = 'arts-hall-main'), 'arts-centre',
  'a building rename updates its entrances');
select is(
  (select building_id from public.correction_reports where entrance_id = 'arts-hall-main'), 'arts-centre',
  'a building rename updates its correction reports');

select * from finish();
rollback;
