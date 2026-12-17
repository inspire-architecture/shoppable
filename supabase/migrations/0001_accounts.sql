-- Accounts, design history, usage events and the billing tables.
--
-- Run once on a fresh Supabase project: paste it into the SQL editor, or use
-- `supabase db push`. Every statement can be run again without harm (tables
-- and indexes are created only if missing; functions, views and policies are
-- replaced), so a run that stopped half-way can simply be repeated.
--
-- Who may do what:
--   * A signed-in user (role `authenticated`, through the anon key) reads and
--     writes only their own profile, designs and design items.
--   * Nobody but the service role touches the event and billing tables or the
--     admin views. The service-role key bypasses row-level security and is
--     used on the server only.
--   * A visitor who is not signed in (role `anon`) can read and write nothing.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  market text not null default 'GB' check (market in ('GB', 'DE')),
  created_at timestamptz not null default now()
);

create table if not exists public.designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tool_slug text not null,
  settings jsonb not null default '{}'::jsonb,
  title text,
  -- Paths in the private bucket `designs`: <user id>/<design id>/<file>.
  photo_path text,
  render_path text,
  -- False when the pictures could not be copied into the bucket.
  stored boolean not null default true,
  total numeric,
  currency text check (currency is null or currency in ('GBP', 'EUR')),
  created_at timestamptz not null default now()
);

create table if not exists public.design_items (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.designs (id) on delete cascade,
  position int not null,
  product_id text,
  name text not null,
  category text,
  price numeric,
  quantity int not null default 1 check (quantity > 0),
  currency text,
  illustrative boolean not null default false,
  retailer text,
  url text
);

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  tool_slug text,
  kind text not null check (kind in ('model', 'render', 'upload')),
  model text,
  input_tokens int,
  output_tokens int,
  cost_usd numeric(12, 6),
  created_at timestamptz not null default now()
);

create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  path text,
  referrer_host text,
  country text,
  -- A hash that changes every day. The IP address is never stored.
  visitor_hash text,
  day date,
  created_at timestamptz not null default now()
);

create table if not exists public.link_clicks (
  id bigint generated always as identity primary key,
  -- Kept without the user once the account is deleted.
  user_id uuid references auth.users (id) on delete set null,
  design_id uuid references public.designs (id) on delete set null,
  product_id text,
  retailer text,
  url text,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  provider_customer_id text,
  plan text,
  status text,
  amount numeric,
  currency text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  provider_ref text unique,
  amount numeric,
  currency text,
  paid_at timestamptz
);

create table if not exists public.affiliate_orders (
  id bigint generated always as identity primary key,
  network text,
  order_ref text,
  click_id bigint references public.link_clicks (id) on delete set null,
  amount numeric,
  commission numeric,
  currency text,
  status text,
  ordered_at timestamptz,
  unique (network, order_ref)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index if not exists profiles_created_at_idx on public.profiles (created_at);
create index if not exists designs_created_at_idx on public.designs (created_at);
create index if not exists designs_user_created_at_idx on public.designs (user_id, created_at desc);
create index if not exists design_items_design_position_idx on public.design_items (design_id, position);
create index if not exists usage_events_created_at_idx on public.usage_events (created_at);
create index if not exists usage_events_user_created_at_idx on public.usage_events (user_id, created_at);
create index if not exists page_views_created_at_idx on public.page_views (created_at);
create index if not exists page_views_day_idx on public.page_views (day);
create index if not exists link_clicks_created_at_idx on public.link_clicks (created_at);
create index if not exists link_clicks_design_idx on public.link_clicks (design_id);
create index if not exists subscriptions_updated_at_idx on public.subscriptions (updated_at);
create index if not exists payments_paid_at_idx on public.payments (paid_at);
create index if not exists payments_user_idx on public.payments (user_id);
create index if not exists affiliate_orders_ordered_at_idx on public.affiliate_orders (ordered_at);
create index if not exists affiliate_orders_click_idx on public.affiliate_orders (click_id);

-- ---------------------------------------------------------------------------
-- A profile for every new user
-- ---------------------------------------------------------------------------

-- Runs with its owner's rights, because the auth service that inserts into
-- auth.users may not write to public.profiles. The search path is empty, so
-- every name in the body is written with its schema and nothing can be put in
-- its way.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(
      left(
        btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')),
        80
      ),
      ''
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- A trigger function is not meant to be called through the API. The auth
-- service's own role, which inserts into auth.users, keeps the right to run it.
revoke all on function public.handle_new_user() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.handle_new_user() to supabase_auth_admin;
  end if;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.designs enable row level security;
alter table public.design_items enable row level security;
alter table public.usage_events enable row level security;
alter table public.page_views enable row level security;
alter table public.link_clicks enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.affiliate_orders enable row level security;

-- Table privileges first, so that the outcome does not depend on the
-- project's default grants. Row-level security then narrows them to own rows.
revoke all on
  public.profiles, public.designs, public.design_items,
  public.usage_events, public.page_views, public.link_clicks,
  public.subscriptions, public.payments, public.affiliate_orders
from public, anon, authenticated;

grant select, insert, update, delete on public.profiles, public.designs, public.design_items
  to authenticated;

grant all on
  public.profiles, public.designs, public.design_items,
  public.usage_events, public.page_views, public.link_clicks,
  public.subscriptions, public.payments, public.affiliate_orders
to service_role;

-- profiles: the row whose id is the user's own.
drop policy if exists "profiles: owner reads" on public.profiles;
create policy "profiles: owner reads" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "profiles: owner inserts" on public.profiles;
create policy "profiles: owner inserts" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "profiles: owner updates" on public.profiles;
create policy "profiles: owner updates" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "profiles: owner deletes" on public.profiles;
create policy "profiles: owner deletes" on public.profiles
  for delete to authenticated
  using (id = (select auth.uid()));

-- designs: rows whose user_id is the user's own.
drop policy if exists "designs: owner reads" on public.designs;
create policy "designs: owner reads" on public.designs
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "designs: owner inserts" on public.designs;
create policy "designs: owner inserts" on public.designs
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "designs: owner updates" on public.designs;
create policy "designs: owner updates" on public.designs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "designs: owner deletes" on public.designs;
create policy "designs: owner deletes" on public.designs
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- design_items: rows of a design the user owns.
drop policy if exists "design_items: owner reads" on public.design_items;
create policy "design_items: owner reads" on public.design_items
  for select to authenticated
  using (
    exists (
      select 1 from public.designs d
      where d.id = design_items.design_id and d.user_id = (select auth.uid())
    )
  );

drop policy if exists "design_items: owner inserts" on public.design_items;
create policy "design_items: owner inserts" on public.design_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.designs d
      where d.id = design_items.design_id and d.user_id = (select auth.uid())
    )
  );

drop policy if exists "design_items: owner updates" on public.design_items;
create policy "design_items: owner updates" on public.design_items
  for update to authenticated
  using (
    exists (
      select 1 from public.designs d
      where d.id = design_items.design_id and d.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.designs d
      where d.id = design_items.design_id and d.user_id = (select auth.uid())
    )
  );

drop policy if exists "design_items: owner deletes" on public.design_items;
create policy "design_items: owner deletes" on public.design_items
  for delete to authenticated
  using (
    exists (
      select 1 from public.designs d
      where d.id = design_items.design_id and d.user_id = (select auth.uid())
    )
  );

-- usage_events, page_views, link_clicks, subscriptions, payments and
-- affiliate_orders have row-level security on and no policy at all: only the
-- service role, which bypasses it, can read or write them.

-- ---------------------------------------------------------------------------
-- Views for the admin panel
-- ---------------------------------------------------------------------------

-- All but the two that read auth.users run with the rights of whoever
-- queries them (security_invoker), so row-level security of the tables
-- underneath applies to anyone but the service role.
create or replace view public.admin_daily_usage
with (security_invoker = true) as
select
  (created_at at time zone 'utc')::date as day,
  tool_slug,
  kind,
  model,
  count(*) as events,
  coalesce(sum(input_tokens), 0) as input_tokens,
  coalesce(sum(output_tokens), 0) as output_tokens,
  coalesce(sum(cost_usd), 0) as cost_usd,
  -- Model turns recorded without a cost: their model has no price in the
  -- site's price table. The admin panel says so instead of showing 0.
  count(*) filter (where kind = 'model' and cost_usd is null) as unpriced
from public.usage_events
group by 1, 2, 3, 4;

create or replace view public.admin_daily_traffic
with (security_invoker = true) as
select
  day,
  count(*) as views,
  count(distinct visitor_hash) as visitors
from public.page_views
group by day;

-- This one reads auth.users, which the API roles cannot read, so it runs with
-- its owner's rights. It is therefore closed to everyone but the service role
-- by the grants below, and must stay that way.
create or replace view public.admin_user_totals as
select
  u.id as user_id,
  u.email,
  u.created_at as joined_at,
  p.display_name,
  p.market,
  (select count(*) from public.designs d where d.user_id = u.id) as designs,
  (select coalesce(sum(e.cost_usd), 0) from public.usage_events e where e.user_id = u.id) as cost_usd,
  s.plan,
  s.status as plan_status
from auth.users u
left join public.profiles p on p.id = u.id
left join public.subscriptions s on s.user_id = u.id;

-- The breakdowns of the admin panel, one row per UTC day and group, so that
-- a long range is a few hundred rows and never the raw events.
create or replace view public.admin_daily_pages
with (security_invoker = true) as
select day, path, count(*) as views
from public.page_views
where path is not null
group by day, path;

create or replace view public.admin_daily_referrers
with (security_invoker = true) as
select day, referrer_host, count(*) as views
from public.page_views
where referrer_host is not null
group by day, referrer_host;

create or replace view public.admin_daily_countries
with (security_invoker = true) as
select day, country, count(*) as views
from public.page_views
group by day, country;

create or replace view public.admin_daily_user_usage
with (security_invoker = true) as
select
  (created_at at time zone 'utc')::date as day,
  user_id,
  count(*) as events,
  -- 'project-render' (a picture made with a paid project) comes with 0003.
  count(*) filter (where kind in ('render', 'project-render')) as renders,
  coalesce(sum(cost_usd), 0) as cost_usd
from public.usage_events
group by 1, 2;

create or replace view public.admin_daily_designs
with (security_invoker = true) as
select
  (created_at at time zone 'utc')::date as day,
  tool_slug,
  count(*) as designs
from public.designs
group by 1, 2;

create or replace view public.admin_daily_clicks
with (security_invoker = true) as
select
  (created_at at time zone 'utc')::date as day,
  retailer,
  design_id,
  product_id,
  count(*) as clicks
from public.link_clicks
group by 1, 2, 3, 4;

-- Like admin_user_totals, this one reads auth.users and so runs with its
-- owner's rights; it gives away nothing but a count per day, and it too is
-- closed to everyone but the service role.
create or replace view public.admin_daily_signups as
select
  (created_at at time zone 'utc')::date as day,
  count(*) as signups
from auth.users
group by 1;

revoke all on
  public.admin_daily_usage, public.admin_daily_traffic, public.admin_user_totals,
  public.admin_daily_pages, public.admin_daily_referrers, public.admin_daily_countries,
  public.admin_daily_user_usage, public.admin_daily_designs, public.admin_daily_clicks,
  public.admin_daily_signups
from public, anon, authenticated;
grant select on
  public.admin_daily_usage, public.admin_daily_traffic, public.admin_user_totals,
  public.admin_daily_pages, public.admin_daily_referrers, public.admin_daily_countries,
  public.admin_daily_user_usage, public.admin_daily_designs, public.admin_daily_clicks,
  public.admin_daily_signups
to service_role;

-- ---------------------------------------------------------------------------
-- Storage: the private bucket of room photos and renders
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('designs', 'designs', false, 20971520, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Objects are stored as <user id>/<design id>/<file>. A user may read the
-- objects under the folder that carries their own id, and nothing else. There
-- is no policy for writing: only the server, with the service role, puts
-- pictures in and takes them out.
drop policy if exists "designs bucket: owner reads" on storage.objects;
create policy "designs bucket: owner reads" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'designs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Once 0003 (paid packages) is in place, a customer may no longer write their
-- designs or read the bucket directly: the server does both. Running this
-- file again must not reopen what 0003 closed, so its own grants and
-- policies above are taken back here whenever the orders table exists.
do $$
begin
  if to_regclass('public.orders') is not null then
    revoke insert, update on public.designs, public.design_items from authenticated;
    drop policy if exists "designs: owner inserts" on public.designs;
    drop policy if exists "designs: owner updates" on public.designs;
    drop policy if exists "design_items: owner inserts" on public.design_items;
    drop policy if exists "design_items: owner updates" on public.design_items;
    drop policy if exists "designs bucket: owner reads" on storage.objects;
  end if;
end;
$$;
