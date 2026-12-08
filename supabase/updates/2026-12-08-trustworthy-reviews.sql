-- EntryAtlas update: make reviews trustworthy.
--
-- Before this update:
--   * "Mark Verified" only checked that the person who sent the report had typed
--     a source, then stamped the feature as checked. The reviewer recorded
--     nothing of their own, so Verified was not an independent check.
--   * When one report on a feature was applied, other pending reports on the
--     same feature stayed pending. A reviewer could later apply a stale report
--     on top of the newer decision.
--   * Double-clicking a review button sent two calls. The second failed with
--     "Pending report not found", which looked like the review had failed.
--   * Each review overwrote the feature's previous value, source and check
--     date with no record of what was there before.
--
-- After this update:
--   * review_correction() takes the reviewer's own verification_note and
--     optional verification_url. A note is required to mark a report Verified,
--     and both are stored on the report and on the feature.
--   * Applying a report (Reported or Verified) marks every other pending report
--     on the same feature as "superseded", with superseded_by pointing at the
--     report that was applied.
--   * Repeating the same decision on a report you already reviewed returns the
--     saved result instead of an error, so a double click is harmless.
--   * Every change to an entrance feature first copies the old row into
--     entrance_feature_history, with who changed it and which report caused it.
--     Reviewers can read the history; nobody can edit it through the API.
--
-- Safe to run more than once. Run it in the Supabase SQL Editor for an existing
-- project, after supabase/updates/2026-12-08-lock-down-report-submission.sql.
-- Fresh projects get the same result from supabase/setup.sql.

begin;

-- New report state. PostgreSQL 12+ allows this inside a transaction; the new
-- value is only used inside function bodies below, which run after commit.
alter type public.correction_state add value if not exists 'superseded';

-- 1. Reviewer's own verification note and link -------------------------------

alter table public.entrance_features
  add column if not exists verification_note text,
  add column if not exists verification_url text;

alter table public.correction_reports
  add column if not exists verification_note text,
  add column if not exists verification_url text,
  add column if not exists superseded_by uuid
    references public.correction_reports(id) on delete set null;

create index if not exists correction_reports_superseded_by_idx
  on public.correction_reports(superseded_by);

do $$ begin
  alter table public.entrance_features
    add constraint feature_verification_note_length
    check (verification_note is null or char_length(verification_note) <= 1000);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.entrance_features
    add constraint feature_verification_url_is_web_url
    check (verification_url is null
      or (verification_url ~* '^https?://' and char_length(verification_url) <= 2000));
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.correction_reports
    add constraint report_verification_note_length
    check (verification_note is null or char_length(verification_note) <= 1000);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.correction_reports
    add constraint report_verification_url_is_web_url
    check (verification_url is null
      or (verification_url ~* '^https?://' and char_length(verification_url) <= 2000));
exception when duplicate_object then null;
end $$;

-- 2. History of old feature values ----------------------------------------------

create table if not exists public.entrance_feature_history (
  id bigint generated always as identity primary key,
  -- No foreign key to entrance_features, so history survives a deleted feature.
  feature_id uuid not null,
  entrance_id text not null,
  feature_key text not null,
  access_value public.access_value not null,
  evidence_status public.evidence_state not null,
  observation text,
  source_description text,
  source_url text,
  verification_note text,
  verification_url text,
  checked_at timestamptz,
  checked_by uuid,
  reported_at timestamptz,
  last_reviewed_at timestamptz,
  updated_at timestamptz,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id) on delete set null,
  report_id uuid references public.correction_reports(id) on delete set null
);

create index if not exists entrance_feature_history_feature_idx
  on public.entrance_feature_history(entrance_id, feature_key, changed_at desc);
create index if not exists entrance_feature_history_report_idx
  on public.entrance_feature_history(report_id);
create index if not exists entrance_feature_history_changed_by_idx
  on public.entrance_feature_history(changed_by);

create or replace function public.record_entrance_feature_history()
returns trigger
language plpgsql
-- Runs with the owner's privileges: nobody has INSERT on the history table.
security definer
set search_path = ''
as $$
begin
  insert into public.entrance_feature_history (
    feature_id, entrance_id, feature_key, access_value, evidence_status,
    observation, source_description, source_url, verification_note,
    verification_url, checked_at, checked_by, reported_at, last_reviewed_at,
    updated_at, changed_by, report_id
  ) values (
    old.id, old.entrance_id, old.feature_key, old.access_value, old.evidence_status,
    old.observation, old.source_description, old.source_url, old.verification_note,
    old.verification_url, old.checked_at, old.checked_by, old.reported_at, old.last_reviewed_at,
    old.updated_at, (select auth.uid()),
    -- review_correction() sets this for the length of its transaction.
    nullif(current_setting('entryatlas.review_report_id', true), '')::uuid
  );
  return new;
end;
$$;

revoke all on function public.record_entrance_feature_history() from public, anon, authenticated;

drop trigger if exists record_entrance_feature_history on public.entrance_features;
create trigger record_entrance_feature_history
  before update on public.entrance_features
  for each row
  when (old is distinct from new)
  execute function public.record_entrance_feature_history();

alter table public.entrance_feature_history enable row level security;
revoke all on public.entrance_feature_history from anon, authenticated;
grant select on public.entrance_feature_history to authenticated;

drop policy if exists "Reviewers can read feature history" on public.entrance_feature_history;
create policy "Reviewers can read feature history" on public.entrance_feature_history
  for select to authenticated using ((select public.is_entryatlas_reviewer()));

-- 3. review_correction with the reviewer's note, superseding and safe repeats ---

-- The old two-argument version is replaced; keeping both would make the RPC
-- ambiguous for PostgREST.
drop function if exists public.review_correction(uuid, public.correction_state);

create or replace function public.review_correction(
  report_id uuid,
  decision public.correction_state,
  verification_note text default null,
  verification_url text default null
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
      verification_url = clean_url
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

revoke all on function public.review_correction(uuid, public.correction_state, text, text) from public, anon, authenticated;
grant execute on function public.review_correction(uuid, public.correction_state, text, text) to authenticated;

-- Still no direct UPDATE for anyone: reviewer decisions go through review_correction().
revoke update on public.correction_reports, public.entrance_features from anon, authenticated;

-- Ask PostgREST to pick up the new function signature and columns now.
notify pgrst, 'reload schema';

commit;
