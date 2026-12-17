-- Merchants, products and their price history, for the budget engine.
--
-- Nothing reads these tables yet: the engine still loads the illustrative
-- demo catalogue. They are where the first real product source (stage 2)
-- will write. Prices are integer minor units (cents, pence); a null price
-- means the source gave none, and the engine then reports the product as
-- missing a price instead of guessing one.
--
-- Visitors and signed-in users may read active merchants and active
-- products, and nothing else. Writing, and the price history, are for the
-- service role only. Like 0001, this file can be run again without harm.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.merchants (
  id text primary key,
  name text not null,
  country text not null,
  website text,
  affiliate_network text,
  affiliate_programme_id text,
  delivery_policy text,
  delivery_fee_minor bigint check (delivery_fee_minor >= 0),
  currency text not null check (currency in ('EUR', 'GBP', 'USD')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  merchant_id text not null references public.merchants (id) on delete cascade,
  country text not null,
  -- Where the record came from (a feed or API name) and its id there.
  source text not null,
  source_product_id text not null,
  name text not null,
  category text not null
    check (category in ('sofa', 'armchair', 'chair', 'bed', 'table', 'lighting', 'rug', 'storage', 'decor')),
  images text[] not null default '{}',
  price_minor bigint check (price_minor >= 0),
  original_price_minor bigint check (original_price_minor >= 0),
  currency text not null check (currency in ('EUR', 'GBP', 'USD')),
  width_cm numeric,
  depth_cm numeric,
  height_cm numeric,
  material text,
  colour text,
  styles text[] not null default '{}',
  availability text not null default 'unknown' check (availability in ('in-stock', 'out-of-stock', 'unknown')),
  delivery_eligible boolean,
  delivery_cost_minor bigint check (delivery_cost_minor >= 0),
  product_url text not null check (product_url like 'https://%'),
  affiliate_url text check (affiliate_url like 'https://%'),
  rating numeric check (rating between 0 and 5),
  rating_count integer check (rating_count >= 0),
  rating_source text,
  illustrative boolean not null default false,
  active boolean not null default true,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_product_id)
);

-- One row each time a source reports a product's price and availability.
create table if not exists public.product_prices (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  price_minor bigint check (price_minor >= 0),
  currency text not null,
  availability text not null,
  observed_at timestamptz not null default now()
);

create index if not exists products_country_category_price_idx
  on public.products (country, category, price_minor);
create index if not exists product_prices_product_observed_idx
  on public.product_prices (product_id, observed_at desc);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.merchants enable row level security;
alter table public.products enable row level security;
alter table public.product_prices enable row level security;

-- Table privileges first, so that the outcome does not depend on the
-- project's default grants.
revoke all on public.merchants, public.products, public.product_prices
from public, anon, authenticated;

grant select on public.merchants, public.products to anon, authenticated;

grant all on public.merchants, public.products, public.product_prices to service_role;

drop policy if exists "merchants: anyone reads active" on public.merchants;
create policy "merchants: anyone reads active" on public.merchants
  for select to anon, authenticated
  using (active);

-- A product is shown only while it and its merchant are both active. The
-- merchants policy limits the subquery to active merchants as well.
drop policy if exists "products: anyone reads active" on public.products;
create policy "products: anyone reads active" on public.products
  for select to anon, authenticated
  using (
    active
    and exists (select 1 from public.merchants m where m.id = merchant_id and m.active)
  );

-- product_prices has row-level security on, no grant to anon or
-- authenticated and no policy: only the service role, which bypasses it, can
-- read or write it.
