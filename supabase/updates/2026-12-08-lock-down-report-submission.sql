-- EntryAtlas update: lock down report submission.
--
-- Before this update:
--   * Anyone holding the publishable key could insert correction reports without
--     signing in, with no rate limit and no record of who sent them.
--   * source_description and source_url had no length limit in the database.
--   * feature_label on a report was whatever the client sent, so a crafted insert
--     could show reviewers a different label from the feature that would change.
--
-- After this update:
--   * Only signed-in users can submit reports (no INSERT for anon).
--   * Each report records submitted_by, always set to the signed-in user.
--   * source_description is limited to 240 characters and source_url to 2,000.
--   * Each user can submit at most 10 reports per rolling hour.
--   * feature_label is copied from entrance_features by the database; any value
--     the client sends is ignored.
--
-- Safe to run more than once. Run it in the Supabase SQL Editor for an existing
-- project, after supabase/updates/2026-12-08-protect-verified-features.sql.
-- Fresh projects get the same result from supabase/setup.sql.

begin;

alter table public.correction_reports
  add column if not exists submitted_by uuid default auth.uid()
    references auth.users(id) on delete set null;

create index if not exists correction_reports_submitted_by_idx
  on public.correction_reports(submitted_by, submitted_at desc);

do $$ begin
  alter table public.correction_reports
    add constraint report_source_description_length
    check (source_description is null or char_length(source_description) <= 240);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.correction_reports
    add constraint report_source_url_length
    check (source_url is null or char_length(source_url) <= 2000);
exception when duplicate_object then null;
end $$;

create or replace function public.prepare_correction_report()
returns trigger
language plpgsql
-- Runs with the owner's privileges so it can count the submitter's earlier
-- reports, which ordinary users cannot read.
security definer
set search_path = ''
as $$
declare
  submitter uuid := (select auth.uid());
  canonical_label text;
  recent_reports integer;
begin
  -- The submitter is always the signed-in user, whatever the client sent.
  new.submitted_by := submitter;

  -- The label reviewers see always comes from the feature that will change.
  select feature.feature_label into canonical_label
  from public.entrance_features as feature
  where feature.entrance_id = new.entrance_id
    and feature.feature_key = new.feature_key;

  if canonical_label is null then
    raise exception 'This entrance feature does not exist' using errcode = '23503';
  end if;
  new.feature_label := canonical_label;

  -- Rate limit: at most 10 reports per user in any rolling hour. The advisory
  -- lock serialises one user's concurrent inserts so they cannot race past it.
  if submitter is not null then
    perform pg_advisory_xact_lock(hashtextextended('entryatlas-report:' || submitter::text, 0));

    select count(*) into recent_reports
    from public.correction_reports as report
    where report.submitted_by = submitter
      and report.submitted_at > now() - interval '1 hour';

    if recent_reports >= 10 then
      raise exception 'You have sent 10 reports in the last hour. Please try again later.'
        using errcode = '54000';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.prepare_correction_report() from public, anon, authenticated;

drop trigger if exists prepare_correction_report on public.correction_reports;
create trigger prepare_correction_report
  before insert on public.correction_reports
  for each row execute function public.prepare_correction_report();

-- Only signed-in users may submit. feature_label stays in the column grant so
-- older clients that still send it keep working; the trigger overwrites it.
revoke insert on public.correction_reports from anon, authenticated;
grant insert (building_id, entrance_id, feature_key, feature_label, suggested_value,
  message, source_description, source_url) on public.correction_reports to authenticated;

drop policy if exists "Visitors can submit pending reports" on public.correction_reports;
drop policy if exists "Signed-in users can submit pending reports" on public.correction_reports;
create policy "Signed-in users can submit pending reports" on public.correction_reports
  for insert to authenticated
  with check (
    submitted_by = (select auth.uid())
    and status = 'pending'
    and reviewed_at is null
    and reviewer_id is null
  );

commit;
