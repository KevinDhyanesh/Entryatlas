-- EntryAtlas update: stop unchecked reports overwriting Verified data.
--
-- Before this update, a reviewer choosing "Accept as Reported" on any pending
-- report overwrote the entrance feature, even when that feature was already
-- Verified. The Verified value, source and check date were replaced by an
-- unchecked report and the feature was downgraded to Reported.
--
-- After this update, review_correction() refuses a "reported" decision when the
-- feature is Verified. The report stays pending so a reviewer can verify it with
-- a source or reject it.
--
-- This file also carries the reviewer write lockdown (review_correction is the
-- only write path), so it is complete on its own.
--
-- Safe to run more than once. Applied in filename order by the Supabase CLI
-- (supabase db push / supabase db reset); the CLI wraps each file in a
-- transaction.


create or replace function public.review_correction(
  report_id uuid,
  decision public.correction_state
)
returns public.correction_reports
language plpgsql
-- Runs with the owner's privileges: reviewers have no direct write access to
-- correction_reports or entrance_features, so this function is the only path
-- for changing them. The reviewer check below is therefore mandatory.
security definer
set search_path = ''
as $$
declare
  current_report public.correction_reports;
  result_report public.correction_reports;
  current_feature_status public.evidence_state;
begin
  if (select auth.uid()) is null or not public.is_entryatlas_reviewer() then
    raise exception 'Reviewer access required' using errcode = '42501';
  end if;

  if decision not in ('reported', 'verified', 'rejected') then
    raise exception 'Unsupported review decision';
  end if;

  select * into current_report
  from public.correction_reports
  where id = report_id and status = 'pending'
  for update;

  if not found then
    raise exception 'Pending report not found';
  end if;

  if decision = 'verified'
     and nullif(trim(current_report.source_description), '') is null
     and current_report.source_url is null then
    raise exception 'Add an independent source before verifying this report';
  end if;

  -- An unchecked ("Reported") decision must never replace data that is already
  -- Verified. Lock the feature row so a concurrent review cannot change it
  -- between this check and the update below.
  select feature.evidence_status into current_feature_status
  from public.entrance_features as feature
  where feature.entrance_id = current_report.entrance_id
    and feature.feature_key = current_report.feature_key
  for update;

  if decision = 'reported' and current_feature_status = 'verified' then
    raise exception 'This feature is already Verified. Mark the report Verified with a source, or reject it.'
      using errcode = '23514';
  end if;

  update public.correction_reports
  set status = decision,
      reviewed_at = now(),
      reviewer_id = (select auth.uid())
  where id = report_id
  returning * into result_report;

  if decision in ('reported', 'verified') then
    update public.entrance_features
    set access_value = current_report.suggested_value,
        evidence_status = case when decision = 'verified' then 'verified'::public.evidence_state else 'reported'::public.evidence_state end,
        observation = current_report.message,
        source_description = coalesce(nullif(trim(current_report.source_description), ''), current_report.source_url),
        source_url = current_report.source_url,
        reported_at = now(),
        checked_at = case when decision = 'verified' then now() else null end,
        checked_by = case when decision = 'verified' then (select auth.uid()) else null end,
        last_reviewed_at = now(),
        updated_at = now()
    where entrance_id = current_report.entrance_id
      and feature_key = current_report.feature_key
      -- Belt and braces: an unchecked report never touches a Verified row.
      and (decision = 'verified' or evidence_status <> 'verified');
  end if;

  return result_report;
end;
$$;

revoke all on function public.review_correction(uuid, public.correction_state) from public, anon, authenticated;
grant execute on function public.review_correction(uuid, public.correction_state) to authenticated;

-- No direct UPDATE for anyone: reviewer decisions go through review_correction().
revoke update on public.correction_reports, public.entrance_features from anon, authenticated;
drop policy if exists "Reviewers can update entrance features" on public.entrance_features;
drop policy if exists "Reviewers can update correction reports" on public.correction_reports;

