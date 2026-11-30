-- A minimal stand-in for the parts of a Supabase database that
-- migrations/0001_accounts.sql and tests/rls.sql rely on, for running them
-- on plain Postgres (15 or later) without a Supabase stack:
--
--   createdb roomlinq_rls
--   psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/tests/local-stub.sql
--   psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/migrations/0001_accounts.sql
--   psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
--
-- It is NOT Supabase: only the roles, auth.users, auth.uid(), the storage
-- tables and storage.foldername() are imitated, as far as the tests need
-- them. Passing here shows that the SQL is valid and that the policies do
-- what the tests say; it does not replace a run against a real project or a
-- local `supabase start` stack. Never run this file on a Supabase database.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end;
$$;

grant usage on schema public to anon, authenticated, service_role;
-- Like Supabase: new tables in public are open to the API roles unless a
-- migration says otherwise. The migration has to cope with that.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb,
  created_at timestamptz not null default now()
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    ),
    ''
  )::uuid
$$;

create schema if not exists storage;
grant usage on schema storage to anon, authenticated, service_role;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  unique (bucket_id, name)
);

alter table storage.objects enable row level security;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;

create or replace function storage.foldername(name text)
returns text[]
language sql
immutable
as $$
  select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1]
$$;
