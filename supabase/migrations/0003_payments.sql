-- Paid design packages (stage 3): prices, orders, the projects an order buys,
-- Stripe's webhook events, and the functions that change them atomically.
--
-- Only the service role touches these tables: row-level security is on and
-- there is no policy, so a customer's own session reads none of them. The
-- server reads a customer's orders and projects for them.
--
-- This migration also takes two writes away from a customer's session:
--   * designs and design_items: insert and update. A paid design is decided
--     by `project_id` and `preview`, so only the server may write them.
--   * the designs bucket: reading. The full-size render is a paid
--     deliverable; the server serves pictures and decides their size.
--
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.package_prices (
  package_code text not null check (package_code in ('basic', 'smart', 'complete')),
  currency text not null check (currency in ('GBP', 'EUR')),
  -- Including tax, in minor units (cents, pence).
  amount_minor bigint not null check (amount_minor between 50 and 100000),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (package_code, currency)
);

-- The owner's prices, as hypotheses to test. No GBP prices: the United
-- Kingdom is not sold until the admin sets them.
insert into public.package_prices (package_code, currency, amount_minor)
values ('basic', 'EUR', 490), ('smart', 'EUR', 990), ('complete', 'EUR', 2490)
on conflict (package_code, currency) do nothing;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  -- Null once the customer has deleted their account: orders are kept for tax.
  user_id uuid references auth.users (id) on delete set null,
  customer_email text not null,
  package_code text not null check (package_code in ('basic', 'smart', 'complete')),
  currency text not null check (currency in ('GBP', 'EUR')),
  -- The language the customer ordered in: their emails and first room name.
  locale text not null default 'en' check (locale in ('en', 'de')),
  -- Copied from package_prices when the order is made, never changed.
  amount_minor bigint not null check (amount_minor > 0),
  design_id uuid references public.designs (id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'expired', 'failed', 'refunded', 'partially_refunded')),
  refunded_minor bigint not null default 0 check (refunded_minor >= 0),
  consent_at timestamptz not null,
  consent_version text not null,
  stripe_session_id text unique,
  stripe_payment_intent text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  order_id uuid not null unique references public.orders (id),
  package_code text not null check (package_code in ('basic', 'smart', 'complete')),
  name text not null,
  designs_total int not null check (designs_total >= 0),
  designs_used int not null default 0 check (designs_used >= 0),
  rooms_total int not null check (rooms_total >= 1),
  budget_breakdown boolean not null,
  home_list boolean not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  check (designs_used <= designs_total)
);

alter table public.designs add column if not exists project_id uuid references public.projects (id) on delete set null;
alter table public.designs add column if not exists room text check (room is null or char_length(room) between 1 and 60);
alter table public.designs add column if not exists preview boolean not null default false;

create table if not exists public.project_rooms (
  project_id uuid not null references public.projects (id) on delete cascade,
  room text not null check (char_length(room) between 1 and 60),
  chosen_design_id uuid references public.designs (id) on delete set null,
  primary key (project_id, room)
);

create table if not exists public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table public.payments add column if not exists order_id uuid unique references public.orders (id) on delete set null;

create index if not exists orders_user_created on public.orders (user_id, created_at desc);
create index if not exists orders_created on public.orders (created_at desc);
create index if not exists projects_user on public.projects (user_id, created_at desc);
create index if not exists designs_project on public.designs (project_id);

-- ---------------------------------------------------------------------------
-- Who may touch what
-- ---------------------------------------------------------------------------

alter table public.package_prices enable row level security;
alter table public.orders enable row level security;
alter table public.projects enable row level security;
alter table public.project_rooms enable row level security;
alter table public.stripe_events enable row level security;

revoke all on
  public.package_prices, public.orders, public.projects, public.project_rooms, public.stripe_events
from public, anon, authenticated;
grant all on
  public.package_prices, public.orders, public.projects, public.project_rooms, public.stripe_events
to service_role;

-- A customer keeps reading and deleting their own designs; the server writes them.
revoke insert, update on public.designs, public.design_items from authenticated;
drop policy if exists "designs: owner inserts" on public.designs;
drop policy if exists "designs: owner updates" on public.designs;
drop policy if exists "design_items: owner inserts" on public.design_items;
drop policy if exists "design_items: owner updates" on public.design_items;

-- Pictures are read by the server only.
drop policy if exists "designs bucket: owner reads" on storage.objects;

-- A picture made with a paid project costs like any other, but is not one of
-- the month's free designs: it is recorded as its own kind.
alter table public.usage_events drop constraint if exists usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check
  check (kind in ('model', 'render', 'project-render', 'upload'));

create or replace view public.admin_daily_user_usage
with (security_invoker = true) as
select
  (created_at at time zone 'utc')::date as day,
  user_id,
  count(*) as events,
  count(*) filter (where kind in ('render', 'project-render')) as renders,
  coalesce(sum(cost_usd), 0) as cost_usd
from public.usage_events
group by 1, 2;

-- ---------------------------------------------------------------------------
-- Functions (service role only)
-- ---------------------------------------------------------------------------

-- What each package gives. Keep in step with src/billing/packages.ts; a test
-- compares the two.
create or replace function public.package_rights(p_code text)
returns table (designs int, rooms int, budget_breakdown boolean, home_list boolean, name text)
language sql
immutable
set search_path = public
as $$
  select r.designs, r.rooms, r.budget_breakdown, r.home_list, r.name from (values
    ('basic', 1, 1, false, false, 'Basic'),
    ('smart', 3, 1, true, false, 'Smart Shopping'),
    ('complete', 15, 5, true, true, 'Complete Home')
  ) as r (code, designs, rooms, budget_breakdown, home_list, name)
  where r.code = p_code
$$;

-- Whether a render may use the project: 'ok', 'used-up', 'rooms' or
-- 'unavailable' (not found, not the user's, or revoked). Reads only.
create or replace function public.check_project(p_project uuid, p_user uuid, p_room text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_project public.projects%rowtype;
  v_room text := btrim(coalesce(p_room, ''));
  v_rooms int;
begin
  select * into v_project from public.projects where id = p_project;
  if not found or v_project.user_id is distinct from p_user or v_project.status <> 'active' then
    return 'unavailable';
  end if;
  if v_project.designs_used >= v_project.designs_total then
    return 'used-up';
  end if;
  if not exists (select 1 from public.project_rooms where project_id = p_project and room = v_room) then
    select count(*) into v_rooms from public.project_rooms where project_id = p_project;
    if v_rooms >= v_project.rooms_total then
      return 'rooms';
    end if;
  end if;
  return 'ok';
end;
$$;

-- Uses one of the project's designs for the user's free design: 'ok',
-- 'used-up', 'rooms', 'unavailable' or 'no-design' (not the user's, gone, or
-- already in a project). The design stops being a preview and becomes the
-- chosen design of its room.
create or replace function public.attach_design(p_project uuid, p_user uuid, p_design uuid, p_room text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project public.projects%rowtype;
  v_room text := btrim(coalesce(p_room, ''));
  v_rooms int;
begin
  if char_length(v_room) not between 1 and 60 then
    raise exception 'a room name has 1 to 60 characters';
  end if;
  select * into v_project from public.projects where id = p_project for update;
  if not found or v_project.user_id is distinct from p_user or v_project.status <> 'active' then
    return 'unavailable';
  end if;
  perform 1 from public.designs
  where id = p_design and user_id = p_user and project_id is null
  for update;
  if not found then
    return 'no-design';
  end if;
  if v_project.designs_used >= v_project.designs_total then
    return 'used-up';
  end if;
  if not exists (select 1 from public.project_rooms where project_id = p_project and room = v_room) then
    select count(*) into v_rooms from public.project_rooms where project_id = p_project;
    if v_rooms >= v_project.rooms_total then
      return 'rooms';
    end if;
  end if;

  update public.projects set designs_used = designs_used + 1 where id = p_project;
  update public.designs set project_id = p_project, room = v_room, preview = false where id = p_design;
  insert into public.project_rooms (project_id, room, chosen_design_id)
  values (p_project, v_room, p_design)
  on conflict (project_id, room) do update set chosen_design_id = excluded.chosen_design_id;
  return 'ok';
end;
$$;

-- Turns a paid Checkout session into the project it bought: 'fulfilled',
-- 'already' (done before), 'mismatch' (Stripe charged another amount or
-- currency: the order fails and needs a refund) or 'missing' (no such order,
-- or the session is not the order's).
create or replace function public.fulfil_order(
  p_order uuid, p_session text, p_intent text, p_amount bigint, p_currency text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_rights record;
  v_project uuid;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found or v_order.stripe_session_id is distinct from p_session then
    return 'missing';
  end if;
  if v_order.status not in ('pending', 'expired') then
    return 'already';
  end if;
  if p_amount is distinct from v_order.amount_minor or upper(p_currency) is distinct from v_order.currency then
    update public.orders
    set status = 'failed', stripe_payment_intent = coalesce(stripe_payment_intent, p_intent)
    where id = p_order;
    return 'mismatch';
  end if;

  select * into v_rights from public.package_rights(v_order.package_code);
  update public.orders
  set status = 'paid', paid_at = now(), stripe_payment_intent = coalesce(p_intent, stripe_payment_intent)
  where id = p_order;
  insert into public.projects
    (user_id, order_id, package_code, name, designs_total, rooms_total, budget_breakdown, home_list)
  values
    (v_order.user_id, v_order.id, v_order.package_code, v_rights.name, v_rights.designs, v_rights.rooms,
     v_rights.budget_breakdown, v_rights.home_list)
  returning id into v_project;
  insert into public.payments (user_id, provider_ref, amount, currency, paid_at, order_id)
  values (v_order.user_id, coalesce(p_intent, v_order.stripe_payment_intent),
          v_order.amount_minor::numeric / 100, v_order.currency, now(), v_order.id);

  -- The preview the customer liked, if it is still theirs and still free.
  if v_order.design_id is not null and v_order.user_id is not null then
    perform public.attach_design(
      v_project, v_order.user_id, v_order.design_id,
      case when v_order.locale = 'de' then 'Raum 1' else 'Room 1' end
    );
  end if;
  return 'fulfilled';
end;
$$;

-- Records the total refunded so far, as Stripe reports it: 'refunded' (all of
-- it; the project is revoked), 'partially_refunded' (the unused designs are
-- taken away), 'unchanged' (nothing new) or 'missing'. Raises for an order
-- that was never paid, so that the webhook is retried.
-- Returns the outcome and the total refunded before this call, read under the
-- row lock, so that the email can state the amount of this refund alone.
drop function if exists public.record_refund(uuid, bigint);
create function public.record_refund(p_order uuid, p_refunded bigint)
returns table (result text, previous_minor bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found then
    return query select 'missing'::text, 0::bigint;
    return;
  end if;
  if v_order.status in ('pending', 'expired') then
    raise exception 'the order has not been paid';
  end if;
  if p_refunded <= v_order.refunded_minor then
    return query select 'unchanged'::text, v_order.refunded_minor;
    return;
  end if;

  update public.orders
  set refunded_minor = least(p_refunded, amount_minor),
      refunded_at = now(),
      status = case
        when p_refunded >= amount_minor then 'refunded'
        when status = 'failed' then 'failed'
        else 'partially_refunded'
      end
  where id = p_order;

  if p_refunded >= v_order.amount_minor then
    update public.projects set status = 'revoked' where order_id = p_order;
    return query select 'refunded'::text, v_order.refunded_minor;
    return;
  end if;
  update public.projects set designs_total = designs_used where order_id = p_order;
  return query select 'partially_refunded'::text, v_order.refunded_minor;
end;
$$;

-- Revokes or restores an order's project (disputes). With p_only_if_paid, only
-- while the order is paid or partly refunded. True when a project changed.
create or replace function public.set_project_status(p_order uuid, p_status text, p_only_if_paid boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.projects p
  set status = p_status
  from public.orders o
  where p.order_id = o.id
    and o.id = p_order
    and (not p_only_if_paid or o.status in ('paid', 'partially_refunded'));
  return found;
end;
$$;

revoke all on function
  public.package_rights(text),
  public.check_project(uuid, uuid, text),
  public.attach_design(uuid, uuid, uuid, text),
  public.fulfil_order(uuid, text, text, bigint, text),
  public.record_refund(uuid, bigint),
  public.set_project_status(uuid, text, boolean)
from public, anon, authenticated;
grant execute on function
  public.package_rights(text),
  public.check_project(uuid, uuid, text),
  public.attach_design(uuid, uuid, uuid, text),
  public.fulfil_order(uuid, text, text, bigint, text),
  public.record_refund(uuid, bigint),
  public.set_project_status(uuid, text, boolean)
to service_role;
