-- Minimal stand-in for the parts of a Supabase database that the EntryAtlas
-- migrations rely on, so the migrations and pgTAP tests can run on plain
-- PostgreSQL (CI and scripts/test-db.sh). A real Supabase database already has
-- all of this; `supabase test db` does not load this file.

do $$ begin
  create role anon nologin noinherit;
exception when duplicate_object then null;
end $$;

do $$ begin
  create role authenticated nologin noinherit;
exception when duplicate_object then null;
end $$;

do $$ begin
  create role service_role nologin noinherit bypassrls;
exception when duplicate_object then null;
end $$;

grant usage on schema public to anon, authenticated, service_role;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key,
  email text
);

-- Same lookup order as Supabase's auth.uid().
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$$;

do $$ begin
  create publication supabase_realtime;
exception when duplicate_object then null;
end $$;

create extension if not exists pgtap;
