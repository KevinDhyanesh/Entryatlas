-- Who can read what, and the rules for submitting correction reports.
-- Runs inside a transaction that is rolled back, so it leaves no data behind.
begin;
select plan(21);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'reviewer@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'visitor@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'busy-visitor@example.test');
insert into public.reviewer_roles (user_id) values ('00000000-0000-4000-8000-0000000000a1');

-- Anonymous visitors -------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is((select count(*)::int from public.buildings), 10, 'anon can read buildings');
select ok((select count(*) from public.entrance_features) > 0, 'anon can read entrance features');
select throws_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message)
    values ('north-library', 'north-library-main', 'ramp', 'Ramp', 'yes', 'There is a ramp')$$,
  '42501', null, 'anon cannot submit a report');
select throws_ok($$select * from public.correction_reports$$, '42501', null, 'anon cannot read reports');
select throws_ok($$select * from public.entrance_feature_history$$, '42501', null, 'anon cannot read feature history');
select throws_ok(
  $$select public.review_correction(gen_random_uuid(), 'reported')$$,
  '42501', null, 'anon cannot call review_correction');

-- A signed-in visitor ------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}';

select lives_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message)
    values ('north-library', 'north-library-main', 'ramp', 'Totally different label', 'yes', 'There is a ramp by the door')$$,
  'a signed-in visitor can submit a report');
select throws_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message, status)
    values ('north-library', 'north-library-main', 'ramp', 'Ramp', 'yes', 'Already checked', 'verified')$$,
  '42501', null, 'a visitor cannot set the report status');
select throws_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message, submitted_by)
    values ('north-library', 'north-library-main', 'ramp', 'Ramp', 'yes', 'Posing as someone', '00000000-0000-4000-8000-0000000000a1')$$,
  '42501', null, 'a visitor cannot choose submitted_by');
select throws_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message, source_description)
    values ('north-library', 'north-library-main', 'ramp', 'Ramp', 'yes', 'Long source', repeat('x', 241))$$,
  '23514', null, 'source_description is limited to 240 characters');
select throws_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message, source_url)
    values ('north-library', 'north-library-main', 'ramp', 'Ramp', 'yes', 'Bad link', 'javascript:alert(1)')$$,
  '23514', null, 'source_url must be an http(s) link');
select throws_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message)
    values ('north-library', 'north-library-main', 'ramp', 'Ramp', 'yes', '  ')$$,
  '23514', null, 'a blank message is refused');
select throws_ok(
  $$update public.entrance_features set access_value = 'yes' where entrance_id = 'north-library-main'$$,
  '42501', null, 'a visitor cannot edit entrance features directly');
select results_eq(
  $$select message from public.correction_reports$$,
  $$values ('There is a ramp by the door'::text)$$,
  'a visitor can read their own reports and nobody else''s');
select throws_ok(
  $$select reviewer_id from public.correction_reports$$,
  '42501', null, 'a visitor cannot see who reviewed a report');

-- Rate limit: ten reports per rolling hour per user.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}';
select lives_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message)
    select 'arts-hall', 'arts-hall-main', 'ramp', 'Ramp', 'yes', 'Report number ' || n from generate_series(1, 10) as n$$,
  'ten reports in an hour are accepted');
select throws_ok(
  $$insert into public.correction_reports (building_id, entrance_id, feature_key, feature_label, suggested_value, message)
    values ('arts-hall', 'arts-hall-main', 'ramp', 'Ramp', 'yes', 'Report number 11')$$,
  '54000', null, 'the eleventh report in an hour is refused');

select is((select count(*)::int from public.correction_reports), 10, 'the second visitor sees only their own ten reports');

-- What the database recorded ------------------------------------------------
reset role;

select results_eq(
  $$select submitted_by, feature_label from public.correction_reports where message = 'There is a ramp by the door'$$,
  $$values ('00000000-0000-4000-8000-0000000000b1'::uuid, 'Ramp'::text)$$,
  'submitted_by is the signed-in user and feature_label comes from the feature, not the client');

-- Reviewers can read reports but still cannot write to tables directly.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.correction_reports), 11, 'a reviewer can read every report');
select throws_ok(
  $$update public.correction_reports set status = 'verified'$$,
  '42501', null, 'a reviewer cannot change reports except through review_correction');

select * from finish();
rollback;
