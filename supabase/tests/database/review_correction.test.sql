-- review_correction(): the only way a report changes the directory.
-- Runs inside a transaction that is rolled back, so it leaves no data behind.
begin;
select plan(31);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'reviewer@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'second-reviewer@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'visitor@example.test');
insert into public.reviewer_roles (user_id) values
  ('00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000000a2');

-- Three pending reports on the North Library ramp and one on its handrails.
insert into public.correction_reports
  (id, building_id, entrance_id, feature_key, feature_label, suggested_value, message, source_description)
values
  ('00000000-0000-4000-8000-000000000001', 'north-library', 'north-library-main', 'ramp', 'Ramp', 'yes', 'Ramp on the left side', 'Visited on Monday'),
  ('00000000-0000-4000-8000-000000000002', 'north-library', 'north-library-main', 'ramp', 'Ramp', 'no', 'No ramp at all', null),
  ('00000000-0000-4000-8000-000000000003', 'north-library', 'north-library-main', 'ramp', 'Ramp', 'limited', 'Ramp is steep', null),
  ('00000000-0000-4000-8000-000000000004', 'north-library', 'north-library-main', 'handrails', 'Handrails', 'yes', 'Rails on both sides', 'Photo from the site visit');

-- Access ----------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}';
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'reported')$$,
  '42501', 'Reviewer access required', 'a signed-in non-reviewer cannot review');

set local request.jwt.claims = '{"role":"authenticated"}';
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'reported')$$,
  '42501', 'Reviewer access required', 'a session with no user id cannot review');

-- Input checks -----------------------------------------------------------------
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'pending')$$,
  '22023', null, '"pending" is not a decision');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-0000000000ff', 'reported')$$,
  'P0002', null, 'an unknown report id is reported as not found');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'verified')$$,
  '23514', null, 'Verified needs the reviewer''s own note');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'verified', '   ')$$,
  '23514', null, 'a blank note does not count');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'verified', 'Checked it', 'ftp://example.test')$$,
  '22023', null, 'the verification link must be http(s)');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'verified', repeat('x', 1001))$$,
  '22001', null, 'the verification note is limited to 1,000 characters');

-- Accept as Reported -------------------------------------------------------------
select is(
  (public.review_correction('00000000-0000-4000-8000-000000000001', 'reported')).status,
  'reported'::public.correction_state, 'a reviewer can accept a report as Reported');
select is(
  (public.review_correction('00000000-0000-4000-8000-000000000001', 'reported')).status,
  'reported'::public.correction_state, 'repeating the same decision returns the saved result (double click)');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'rejected')$$,
  '55000', 'This report has already been reviewed.', 'a different decision on a reviewed report is refused');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}';
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000001', 'reported')$$,
  '55000', null, 'another reviewer repeating the decision gets an error, not a silent success');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000002', 'reported')$$,
  '55000', 'A newer review of this feature has already replaced this report.',
  'a superseded report cannot be applied');

reset role;

select results_eq(
  $$select access_value::text, evidence_status::text, observation, checked_at is null, checked_by is null
    from public.entrance_features where entrance_id = 'north-library-main' and feature_key = 'ramp'$$,
  $$values ('yes', 'reported', 'Ramp on the left side', true, true)$$,
  'Reported updates the feature without claiming a check');
select results_eq(
  $$select id, status::text, superseded_by from public.correction_reports
    where id in ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003') order by id$$,
  $$values ('00000000-0000-4000-8000-000000000002'::uuid, 'superseded', '00000000-0000-4000-8000-000000000001'::uuid),
           ('00000000-0000-4000-8000-000000000003'::uuid, 'superseded', '00000000-0000-4000-8000-000000000001'::uuid)$$,
  'other pending reports on the same feature are superseded by the applied one');
select is(
  (select status::text from public.correction_reports where id = '00000000-0000-4000-8000-000000000004'),
  'pending', 'pending reports on other features are untouched');
select results_eq(
  $$select access_value::text, evidence_status::text, changed_by, report_id
    from public.entrance_feature_history where entrance_id = 'north-library-main' and feature_key = 'ramp'$$,
  $$values ('unknown', 'unknown', '00000000-0000-4000-8000-0000000000a1'::uuid, '00000000-0000-4000-8000-000000000001'::uuid)$$,
  'the old value is kept in history with the reviewer and the report');

-- Mark Verified ------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}';
select is(
  (public.review_correction('00000000-0000-4000-8000-000000000004', 'verified',
    '  Walked the entrance and checked both rails  ', 'https://example.test/photo')).verification_note,
  'Walked the entrance and checked both rails', 'Verified saves the trimmed note on the report');

reset role;
select results_eq(
  $$select access_value::text, evidence_status::text, checked_by, checked_at is not null,
           verification_note, verification_url, source_description
    from public.entrance_features where entrance_id = 'north-library-main' and feature_key = 'handrails'$$,
  $$values ('yes', 'verified', '00000000-0000-4000-8000-0000000000a2'::uuid, true,
            'Walked the entrance and checked both rails', 'https://example.test/photo', 'Photo from the site visit')$$,
  'Verified records the reviewer, check date, note and link on the feature');

-- Verified data is protected from unchecked reports ------------------------------
insert into public.correction_reports
  (id, building_id, entrance_id, feature_key, feature_label, suggested_value, message)
values
  ('00000000-0000-4000-8000-000000000005', 'north-library', 'north-library-main', 'handrails', 'Handrails', 'no', 'Rails were removed'),
  ('00000000-0000-4000-8000-000000000006', 'north-library', 'north-library-main', 'handrails', 'Handrails', 'limited', 'Only one rail left');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000005', 'reported')$$,
  '23514', null, 'Reported cannot overwrite a Verified feature');
select is(
  (select status::text from public.correction_reports where id = '00000000-0000-4000-8000-000000000005'),
  'pending', 'the refused report stays pending');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000005', 'rejected')$$,
  '23514', null, 'rejecting needs a reason');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000005', 'rejected', null, null, '   ')$$,
  '23514', null, 'a blank rejection reason does not count');
select throws_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000005', 'rejected', null, null, repeat('x', 501))$$,
  '22001', null, 'the rejection reason is limited to 500 characters');
select is(
  (public.review_correction('00000000-0000-4000-8000-000000000005', 'rejected', null, null,
    '  The rails were still there on 10 Dec  ')).status,
  'rejected'::public.correction_state, 'a report can be rejected with a reason');
select is(
  (select status::text from public.correction_reports where id = '00000000-0000-4000-8000-000000000006'),
  'pending', 'rejecting a report does not supersede the others');

reset role;
select is(
  (select rejection_reason from public.correction_reports where id = '00000000-0000-4000-8000-000000000005'),
  'The rails were still there on 10 Dec', 'the trimmed rejection reason is saved on the report');
select results_eq(
  $$select access_value::text, evidence_status::text from public.entrance_features
    where entrance_id = 'north-library-main' and feature_key = 'handrails'$$,
  $$values ('yes', 'verified')$$,
  'rejecting leaves the Verified feature unchanged');

set local role authenticated;
select lives_ok(
  $$select public.review_correction('00000000-0000-4000-8000-000000000006', 'verified', 'Went back and saw one rail')$$,
  'a new Verified review can replace Verified data');

reset role;
select results_eq(
  $$select access_value::text, checked_by from public.entrance_features
    where entrance_id = 'north-library-main' and feature_key = 'handrails'$$,
  $$values ('limited', '00000000-0000-4000-8000-0000000000a1'::uuid)$$,
  'the feature now shows the newer Verified check');
select is(
  (select count(*)::int from public.entrance_feature_history
    where entrance_id = 'north-library-main' and feature_key = 'handrails'),
  2, 'each applied review adds one history row');

select * from finish();
rollback;
