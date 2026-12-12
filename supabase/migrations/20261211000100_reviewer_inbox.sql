-- EntryAtlas update: a better reviewer inbox.
--
-- Before this update:
--   * Rejecting a report recorded no reason, so the person who sent it never
--     learned why.
--   * Nobody could read their own reports, so there was no "My reports" view.
--   * Every signed-in reviewer could read reviewer_id on any report; nothing
--     in the app uses it.
--
-- After this update:
--   * correction_reports.rejection_reason holds the reviewer's reason, up to
--     500 characters. review_correction() takes it as a fifth argument and
--     requires it when the decision is "rejected".
--   * A signed-in user can read the reports they submitted (submitted_by is
--     their own id), including the decision, the reason and the reviewer's note.
--   * Signed-in users can read every column of correction_reports except
--     reviewer_id, so a reporter cannot see which account reviewed them.
--   * An index on (status, reviewed_at) keeps the paged "Reviewed" tab fast.
--
-- Safe to run more than once. Applied in filename order by the Supabase CLI
-- (supabase db push / supabase db reset); the CLI wraps each file in a
-- transaction.


-- 1. Rejection reason ---------------------------------------------------------

alter table public.correction_reports
  add column if not exists rejection_reason text;

do $$ begin
  alter table public.correction_reports
    add constraint report_rejection_reason_length
    check (rejection_reason is null or char_length(rejection_reason) <= 500);
exception when duplicate_object then null;
end $$;

create index if not exists correction_reports_reviewed_idx
  on public.correction_reports(status, reviewed_at desc);

-- 2. review_correction with a rejection reason ----------------------------------

-- The four-argument version is replaced; keeping both would make the RPC
-- ambiguous for PostgREST.
drop function if exists public.review_correction(uuid, public.correction_state, text, text);

create or replace function public.review_correction(
  report_id uuid,
  decision public.correction_state,
  verification_note text default null,
  verification_url text default null,
  rejection_reason text default null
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
  reviewer uuid := (select auth.uid());
  clean_note text := nullif(trim(review_correction.verification_note), '');
  clean_url text := nullif(trim(review_correction.verification_url), '');
  clean_reason text := nullif(trim(review_correction.rejection_reason), '');
  current_report public.correction_reports;
  result_report public.correction_reports;
  current_feature_status public.evidence_state;
begin
  if reviewer is null or not public.is_entryatlas_reviewer() then
    raise exception 'Reviewer access required' using errcode = '42501';
  end if;

  if decision not in ('reported', 'verified', 'rejected') then
    raise exception 'Unsupported review decision' using errcode = '22023';
  end if;

  -- Lock the report first. A second click waits here until the first call
  -- commits, then sees the saved decision below.
  select * into current_report
  from public.correction_reports as report
  where report.id = review_correction.report_id
  for update;

  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;

  if current_report.status <> 'pending' then
    -- The same reviewer repeating the same decision (a double click, or a retry
    -- after a dropped connection) gets the saved result, not an error.
    if current_report.status = decision and current_report.reviewer_id = reviewer then
      return current_report;
    end if;
    if current_report.status = 'superseded' then
      raise exception 'A newer review of this feature has already replaced this report.'
        using errcode = '55000';
    end if;
    raise exception 'This report has already been reviewed.' using errcode = '55000';
  end if;

  if clean_note is not null and char_length(clean_note) > 1000 then
    raise exception 'Keep the verification note under 1,000 characters.' using errcode = '22001';
  end if;

  if clean_url is not null
     and (clean_url !~* '^https?://' or char_length(clean_url) > 2000) then
    raise exception 'The verification link must start with http:// or https://.' using errcode = '22023';
  end if;

  -- Verified means a reviewer checked it themselves: they must say how.
  if decision = 'verified' and clean_note is null then
    raise exception 'Add your own verification note (what you checked, and how) before marking this Verified.'
      using errcode = '23514';
  end if;

  -- The person who sent the report sees this reason in "My reports".
  if decision = 'rejected' and clean_reason is null then
    raise exception 'Say why you are rejecting this report. The person who sent it will see your reason.'
      using errcode = '23514';
  end if;

  if clean_reason is not null and char_length(clean_reason) > 500 then
    raise exception 'Keep the rejection reason under 500 characters.' using errcode = '22001';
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
    raise exception 'This feature is already Verified. Mark the report Verified with your own check, or reject it.'
      using errcode = '23514';
  end if;

  -- Lets the history trigger record which report caused the change.
  perform set_config('entryatlas.review_report_id', current_report.id::text, true);

  update public.correction_reports as report
  set status = decision,
      reviewed_at = now(),
      reviewer_id = reviewer,
      verification_note = clean_note,
      verification_url = clean_url,
      rejection_reason = case when decision = 'rejected' then clean_reason end
  where report.id = current_report.id
  returning * into result_report;

  if decision in ('reported', 'verified') then
    update public.entrance_features as feature
    set access_value = current_report.suggested_value,
        evidence_status = case when decision = 'verified' then 'verified'::public.evidence_state else 'reported'::public.evidence_state end,
        observation = current_report.message,
        source_description = coalesce(
          nullif(trim(current_report.source_description), ''),
          current_report.source_url,
          case when decision = 'verified' then clean_note end
        ),
        source_url = current_report.source_url,
        verification_note = case when decision = 'verified' then clean_note end,
        verification_url = case when decision = 'verified' then clean_url end,
        reported_at = now(),
        checked_at = case when decision = 'verified' then now() else null end,
        checked_by = case when decision = 'verified' then reviewer else null end,
        last_reviewed_at = now(),
        updated_at = now()
    where feature.entrance_id = current_report.entrance_id
      and feature.feature_key = current_report.feature_key
      -- Belt and braces: an unchecked report never touches a Verified row.
      and (decision = 'verified' or feature.evidence_status <> 'verified');

    -- Other pending reports on this feature were written against the old
    -- value. Close them so nobody applies them on top of this decision.
    update public.correction_reports as sibling
    set status = 'superseded'::public.correction_state,
        reviewed_at = now(),
        reviewer_id = reviewer,
        superseded_by = current_report.id
    where sibling.entrance_id = current_report.entrance_id
      and sibling.feature_key = current_report.feature_key
      and sibling.status = 'pending'
      and sibling.id <> current_report.id;
  end if;

  return result_report;
end;
$$;

revoke all on function public.review_correction(uuid, public.correction_state, text, text, text) from public, anon, authenticated;
grant execute on function public.review_correction(uuid, public.correction_state, text, text, text) to authenticated;

-- 3. "My reports": submitters read their own reports -----------------------------

drop policy if exists "Submitters can read their own reports" on public.correction_reports;
create policy "Submitters can read their own reports" on public.correction_reports
  for select to authenticated
  using (submitted_by is not null and submitted_by = (select auth.uid()));

-- Every column except reviewer_id, so a reporter cannot see which account
-- reviewed their report. Reviewers do not need it in the app either.
revoke select on public.correction_reports from anon, authenticated;
grant select (id, building_id, entrance_id, feature_key, feature_label, suggested_value,
  message, source_description, source_url, status, submitted_at, reviewed_at,
  submitted_by, verification_note, verification_url, superseded_by, rejection_reason)
  on public.correction_reports to authenticated;

-- Ask PostgREST to pick up the new function signature and columns now.
notify pgrst, 'reload schema';
