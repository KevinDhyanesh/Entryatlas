-- EntryAtlas shared access directory and reviewer workflow.
-- Run in the Supabase SQL Editor for a fresh EntryAtlas project.

create extension if not exists pgcrypto;

do $$ begin
  create type public.access_value as enum ('yes', 'no', 'limited', 'unknown');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.evidence_state as enum ('unknown', 'reported', 'verified');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.correction_state as enum ('pending', 'reported', 'verified', 'rejected', 'superseded');
exception when duplicate_object then null;
end $$;

-- Older projects created the type without 'superseded'.
alter type public.correction_state add value if not exists 'superseded';

create table if not exists public.buildings (
  id text primary key,
  name text not null,
  description text not null default '',
  area text not null default '',
  image_path text not null default ''
);

create table if not exists public.entrances (
  id text primary key,
  building_id text not null references public.buildings(id) on delete cascade,
  label text not null,
  location_description text not null default '',
  created_at timestamptz not null default now(),
  unique (id, building_id)
);

create table if not exists public.entrance_features (
  id uuid primary key default gen_random_uuid(),
  entrance_id text not null references public.entrances(id) on delete cascade,
  feature_key text not null,
  feature_label text not null,
  display_order integer not null default 0,
  access_value public.access_value not null default 'unknown',
  evidence_status public.evidence_state not null default 'unknown',
  observation text,
  source_description text,
  source_url text,
  -- The reviewer's own check, recorded when they mark the feature Verified.
  verification_note text,
  verification_url text,
  checked_at timestamptz,
  checked_by uuid references auth.users(id) on delete set null,
  reported_at timestamptz,
  last_reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (entrance_id, feature_key),
  constraint verified_requires_check check (
    evidence_status <> 'verified' or checked_at is not null
  ),
  constraint verified_requires_source check (
    evidence_status <> 'verified' or nullif(trim(source_description), '') is not null
  ),
  constraint source_url_is_web_url check (
    source_url is null or source_url ~* '^https?://'
  ),
  constraint feature_verification_note_length check (
    verification_note is null or char_length(verification_note) <= 1000
  ),
  constraint feature_verification_url_is_web_url check (
    verification_url is null
      or (verification_url ~* '^https?://' and char_length(verification_url) <= 2000)
  )
);

create table if not exists public.reviewer_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null
);

create table if not exists public.correction_reports (
  id uuid primary key default gen_random_uuid(),
  building_id text not null references public.buildings(id) on delete cascade,
  entrance_id text not null,
  feature_key text not null,
  feature_label text not null,
  suggested_value public.access_value not null,
  message text not null,
  source_description text,
  source_url text,
  status public.correction_state not null default 'pending',
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id uuid references auth.users(id) on delete set null,
  submitted_by uuid default auth.uid() references auth.users(id) on delete set null,
  -- The reviewer's own note and link, saved with their decision.
  verification_note text,
  verification_url text,
  -- Set when another report on the same feature was applied first.
  superseded_by uuid references public.correction_reports(id) on delete set null,
  constraint correction_entrance_matches_building
    foreign key (entrance_id, building_id)
    references public.entrances(id, building_id) on delete cascade,
  constraint correction_feature_exists
    foreign key (entrance_id, feature_key)
    references public.entrance_features(entrance_id, feature_key) on delete cascade,
  constraint correction_message_length check (char_length(trim(message)) between 3 and 1000),
  constraint report_review_fields_match_status check (
    (status = 'pending' and reviewed_at is null and reviewer_id is null)
    or (status <> 'pending' and reviewed_at is not null and reviewer_id is not null)
  ),
  constraint report_source_url_is_web_url check (
    source_url is null or source_url ~* '^https?://'
  ),
  constraint report_source_description_length check (
    source_description is null or char_length(source_description) <= 240
  ),
  constraint report_source_url_length check (
    source_url is null or char_length(source_url) <= 2000
  ),
  constraint report_verification_note_length check (
    verification_note is null or char_length(verification_note) <= 1000
  ),
  constraint report_verification_url_is_web_url check (
    verification_url is null
      or (verification_url ~* '^https?://' and char_length(verification_url) <= 2000)
  )
);

-- Re-running on an older project: add what the table above now creates.
alter table public.correction_reports
  add column if not exists submitted_by uuid default auth.uid()
    references auth.users(id) on delete set null;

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

create index if not exists entrances_building_id_idx on public.entrances(building_id);
create index if not exists entrance_features_entrance_idx on public.entrance_features(entrance_id, display_order);
create index if not exists correction_reports_pending_idx on public.correction_reports(status, submitted_at desc);
create index if not exists correction_reports_building_idx on public.correction_reports(building_id, entrance_id);
create index if not exists correction_reports_entrance_building_idx on public.correction_reports(entrance_id, building_id);
create index if not exists correction_reports_entrance_feature_idx on public.correction_reports(entrance_id, feature_key);
create index if not exists correction_reports_reviewer_idx on public.correction_reports(reviewer_id);
create index if not exists entrance_features_checked_by_idx on public.entrance_features(checked_by);
create index if not exists reviewer_roles_granted_by_idx on public.reviewer_roles(granted_by);
create index if not exists correction_reports_submitted_by_idx on public.correction_reports(submitted_by, submitted_at desc);

create or replace function public.is_entryatlas_reviewer()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.reviewer_roles as reviewer
    where reviewer.user_id = (select auth.uid())
  );
$$;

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

-- History of old feature values: every change copies the old row here first.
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

alter table public.buildings enable row level security;
alter table public.entrances enable row level security;
alter table public.entrance_features enable row level security;
alter table public.reviewer_roles enable row level security;
alter table public.correction_reports enable row level security;
alter table public.entrance_feature_history enable row level security;

revoke all on public.buildings, public.entrances, public.entrance_features,
  public.reviewer_roles, public.correction_reports, public.entrance_feature_history
  from anon, authenticated;

grant select on public.buildings, public.entrances, public.entrance_features to anon, authenticated;
grant select on public.reviewer_roles to authenticated;
-- Only signed-in users may submit reports. feature_label stays in the column grant
-- so older clients that still send it keep working; a trigger overwrites it.
grant insert (building_id, entrance_id, feature_key, feature_label, suggested_value,
  message, source_description, source_url) on public.correction_reports to authenticated;
grant select on public.correction_reports to authenticated;
grant select on public.entrance_feature_history to authenticated;
-- No direct UPDATE for anyone: reviewer decisions go through review_correction().
revoke update on public.correction_reports, public.entrance_features from anon, authenticated;
revoke all on function public.is_entryatlas_reviewer() from public, anon, authenticated;
revoke all on function public.review_correction(uuid, public.correction_state, text, text) from public, anon, authenticated;
grant execute on function public.is_entryatlas_reviewer() to authenticated;
grant execute on function public.review_correction(uuid, public.correction_state, text, text) to authenticated;

drop policy if exists "Public can read buildings" on public.buildings;
create policy "Public can read buildings" on public.buildings
  for select to anon, authenticated using (true);

drop policy if exists "Public can read entrances" on public.entrances;
create policy "Public can read entrances" on public.entrances
  for select to anon, authenticated using (true);

drop policy if exists "Public can read entrance features" on public.entrance_features;
create policy "Public can read entrance features" on public.entrance_features
  for select to anon, authenticated using (true);

-- Removed: reviewers used to be able to update entrance features directly,
-- which bypassed review_correction(). Dropped here so re-running cleans up old setups.
drop policy if exists "Reviewers can update entrance features" on public.entrance_features;

drop policy if exists "Reviewers can read their own role" on public.reviewer_roles;
create policy "Reviewers can read their own role" on public.reviewer_roles
  for select to authenticated using (user_id = (select auth.uid()));

-- Replaced: anonymous visitors used to be able to submit reports.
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

drop policy if exists "Reviewers can read correction reports" on public.correction_reports;
create policy "Reviewers can read correction reports" on public.correction_reports
  for select to authenticated using ((select public.is_entryatlas_reviewer()));

-- Removed for the same reason: report status changes go through review_correction().
drop policy if exists "Reviewers can update correction reports" on public.correction_reports;

drop policy if exists "Reviewers can read feature history" on public.entrance_feature_history;
create policy "Reviewers can read feature history" on public.entrance_feature_history
  for select to authenticated using ((select public.is_entryatlas_reviewer()));

-- Fictional directory records for the prototype. All access observations start unknown.
insert into public.buildings (id, name, description, area, image_path) values
  ('north-library', 'North Library', 'Library and study spaces', 'North Quad · fictional campus', '/images/north-library.jpg'),
  ('arts-hall', 'Arts Hall', 'Classrooms, studios, and event spaces', 'Garden Walk · fictional campus', '/images/arts-hall.jpg'),
  ('science-annex', 'Student Union', 'Dining, student services, and gathering spaces', 'East Lawn · fictional campus', '/images/student-union.jpg'),
  ('science-center', 'Science Center', 'Teaching labs and classrooms', 'West Quad · fictional campus', '/images/science-center.jpg'),
  ('health-center', 'Campus Health Center', 'Student health and wellness services', 'South Walk · fictional campus', '/images/health-center.jpg'),
  ('cedar-commons', 'Cedar Commons', 'Dining and shared campus spaces', 'Central Green · fictional campus', '/images/cedar-commons.jpg'),
  ('west-auditorium', 'West Auditorium', 'Lectures, performances, and campus events', 'Ridge Court · fictional campus', '/images/west-auditorium.jpg'),
  ('east-residence', 'East Residence Hall', 'Student housing and shared facilities', 'Harbor Walk · fictional campus', '/images/east-residence.jpg'),
  ('athletics-pavilion', 'Athletics Pavilion', 'Sports, fitness, and recreation', 'North Field · fictional campus', '/images/athletics-pavilion.jpg'),
  ('student-services', 'Student Services Center', 'Admissions and student support', 'Garden Walk · fictional campus', '/images/student-services.jpg')
on conflict (id) do nothing;

insert into public.entrances (id, building_id, label, location_description) values
  ('north-library-main', 'north-library', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('arts-hall-main', 'arts-hall', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('student-union-main', 'science-annex', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('science-center-main', 'science-center', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('health-center-main', 'health-center', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('cedar-commons-main', 'cedar-commons', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('west-auditorium-main', 'west-auditorium', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('east-residence-main', 'east-residence', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('athletics-pavilion-main', 'athletics-pavilion', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('student-services-main', 'student-services', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.')
on conflict (id) do nothing;

insert into public.entrance_features (entrance_id, feature_key, feature_label, display_order)
select entrances.id, features.feature_key, features.feature_label, features.display_order
from public.entrances as entrances
cross join (values
  ('step-free-access', 'Step-free access', 1),
  ('steps-or-raised-threshold', 'Steps or raised threshold', 2),
  ('handrails', 'Handrails', 3),
  ('lift-access', 'Lift access', 4),
  ('accessible-toilet', 'Accessible toilet', 5),
  ('tactile-wayfinding', 'Tactile wayfinding', 6),
  ('audio-information', 'Audio information', 7),
  ('ramp', 'Ramp', 8),
  ('automatic-door', 'Automatic door', 9)
) as features(feature_key, feature_label, display_order)
on conflict (entrance_id, feature_key) do nothing;

do $$ begin
  alter publication supabase_realtime add table public.entrance_features;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.correction_reports;
exception when duplicate_object then null;
end $$;

-- New Supabase projects no longer expose new public tables automatically.
-- Expose buildings, entrances, entrance_features, correction_reports, and the two
-- reviewer RPC functions in Dashboard > Integrations > Data API after setup.
