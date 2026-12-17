-- Row-level security tests for migrations/0002_products.sql.
--
-- Run with psql against a database you can throw away that has both
-- migrations applied: a local `supabase start` stack, or plain Postgres
-- prepared with tests/local-stub.sql (see supabase/README.md).
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/products-rls.sql
--
-- Connect as the database owner (`postgres`). Everything happens in one
-- transaction that is rolled back at the end. The script stops at the first
-- failed assertion; "products RLS tests passed" is printed only when all of
-- them hold.
--
-- One active and one inactive merchant, each with one product, and one price
-- observation. Visitors and signed-in users may read active merchants and
-- products and nothing else; the price history is for the service role only.

\set ON_ERROR_STOP on

begin;

-- ---------------------------------------------------------------------------
-- Fixtures (as the owner)
-- ---------------------------------------------------------------------------

insert into public.merchants (id, name, country, currency, active)
values
  ('rls-open', 'Open Furniture', 'DE', 'EUR', true),
  ('rls-closed', 'Closed Furniture', 'DE', 'EUR', false);

insert into public.products
  (id, merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url, active)
values
  ('c0000000-0000-4000-8000-000000000001', 'rls-open', 'DE', 'rls-test', 'open-1', 'Open sofa', 'sofa',
   49900, 'EUR', 'https://example.com/open-sofa', true),
  ('c0000000-0000-4000-8000-000000000002', 'rls-closed', 'DE', 'rls-test', 'closed-1', 'Hidden sofa', 'sofa',
   59900, 'EUR', 'https://example.com/hidden-sofa', false),
  -- Active itself, but its merchant is not: it must stay hidden too.
  ('c0000000-0000-4000-8000-000000000003', 'rls-closed', 'DE', 'rls-test', 'closed-2', 'Orphan sofa', 'sofa',
   69900, 'EUR', 'https://example.com/orphan-sofa', true);

insert into public.product_prices (product_id, price_minor, currency, availability)
values ('c0000000-0000-4000-8000-000000000001', 49900, 'EUR', 'in-stock');

-- ---------------------------------------------------------------------------
-- 0. What is open to visitors
-- ---------------------------------------------------------------------------

do $$
begin
  -- The only policies for visitors are the two read policies below, and
  -- they only read.
  assert (
    select count(*) from pg_policies
    where schemaname = 'public' and tablename in ('merchants', 'products', 'product_prices')
  ) = 2, 'the catalogue tables do not have exactly two policies';
  assert not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename in ('merchants', 'products', 'product_prices')
      and (cmd <> 'SELECT' or roles && array['public']::name[])
  ), 'a catalogue policy does more than read, or applies to every role';
  assert not has_table_privilege('anon', 'public.product_prices', 'select'), 'anon can read product_prices';
  assert not has_table_privilege('authenticated', 'public.product_prices', 'select'),
    'authenticated can read product_prices';
  assert has_table_privilege('service_role', 'public.product_prices', 'select'), 'service_role cannot read product_prices';
  assert not has_table_privilege('anon', 'public.products', 'insert'), 'anon can insert products';
  assert not has_table_privilege('authenticated', 'public.merchants', 'update'), 'authenticated can update merchants';
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Constraints (as the owner)
-- ---------------------------------------------------------------------------

do $$
begin
  begin
    insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
    values ('rls-open', 'DE', 'rls-test', 'negative', 'Negative sofa', 'sofa', -1, 'EUR', 'https://example.com/n');
    raise exception 'TEST FAILED: a product took a negative price';
  exception when check_violation then null;
  end;

  begin
    insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
    values ('rls-open', 'DE', 'rls-test', 'plain-http', 'Plain sofa', 'sofa', 100, 'EUR', 'http://x');
    raise exception 'TEST FAILED: a product took a link that is not https';
  exception when check_violation then null;
  end;

  begin
    insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
    values ('rls-open', 'DE', 'rls-test', 'open-1', 'Duplicate sofa', 'sofa', 100, 'EUR', 'https://example.com/d');
    raise exception 'TEST FAILED: the same source product was stored twice';
  exception when unique_violation then null;
  end;

  begin
    insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
    values ('rls-open', 'DE', 'rls-test', 'bad-category', 'Bad', 'fridge', 100, 'EUR', 'https://example.com/b');
    raise exception 'TEST FAILED: a product took an unknown category';
  exception when check_violation then null;
  end;

  begin
    insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
    values ('rls-open', 'DE', 'rls-test', 'bad-currency', 'Bad', 'sofa', 100, 'BGN', 'https://example.com/c');
    raise exception 'TEST FAILED: a product took an unsupported currency';
  exception when check_violation then null;
  end;

  -- A product without a known price is allowed: the engine reports it as
  -- missing a price instead of inventing one.
  insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
  values ('rls-open', 'DE', 'rls-test', 'no-price', 'Unpriced sofa', 'sofa', null, 'EUR', 'https://example.com/u');
  assert (select availability from public.products where source_product_id = 'no-price') = 'unknown',
    'availability does not default to unknown';
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. A visitor who is not signed in, then a signed-in user
-- ---------------------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

do $$
begin
  assert (select count(*) from public.merchants) = 1, 'a visitor does not see exactly the active merchant';
  assert (select id from public.merchants) = 'rls-open', 'a visitor sees the wrong merchant';
  assert (select count(*) from public.products where source = 'rls-test' and active) = 2,
    'a visitor does not see the active products';
  assert (select count(*) from public.products where not active) = 0, 'a visitor sees an inactive product';
  assert (select count(*) from public.products where merchant_id = 'rls-closed') = 0,
    'a visitor sees a product of an inactive merchant';

  begin
    perform count(*) from public.product_prices;
    raise exception 'TEST FAILED: a visitor can read the price history';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
    values ('rls-open', 'DE', 'rls-test', 'forged', 'Forged sofa', 'sofa', 1, 'EUR', 'https://example.com/f');
    raise exception 'TEST FAILED: a visitor wrote a product';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.products set price_minor = 1 where source_product_id = 'open-1';
    raise exception 'TEST FAILED: a visitor changed a price';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.merchants (id, name, country, currency) values ('forged', 'Forged', 'DE', 'EUR');
    raise exception 'TEST FAILED: a visitor wrote a merchant';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"role": "authenticated", "sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}', true);

do $$
begin
  assert (select count(*) from public.merchants) = 1, 'a signed-in user does not see exactly the active merchant';
  assert (select count(*) from public.products where not active) = 0, 'a signed-in user sees an inactive product';
  assert (select count(*) from public.products where merchant_id = 'rls-closed') = 0,
    'a signed-in user sees a product of an inactive merchant';
  assert (select count(*) from public.products where source_product_id = 'open-1') = 1,
    'a signed-in user does not see the active product';

  begin
    perform count(*) from public.product_prices;
    raise exception 'TEST FAILED: a signed-in user can read the price history';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.products (merchant_id, country, source, source_product_id, name, category, price_minor, currency, product_url)
    values ('rls-open', 'DE', 'rls-test', 'forged', 'Forged sofa', 'sofa', 1, 'EUR', 'https://example.com/f');
    raise exception 'TEST FAILED: a signed-in user wrote a product';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.products where source_product_id = 'open-1';
    raise exception 'TEST FAILED: a signed-in user deleted a product';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.product_prices (product_id, price_minor, currency, availability)
    values ('c0000000-0000-4000-8000-000000000001', 1, 'EUR', 'in-stock');
    raise exception 'TEST FAILED: a signed-in user wrote a price observation';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Deleting a merchant removes its products and their price history
-- ---------------------------------------------------------------------------

reset role;

do $$
begin
  delete from public.merchants where id = 'rls-open';
  assert (select count(*) from public.products where merchant_id = 'rls-open') = 0,
    'deleting a merchant left its products';
  assert (select count(*) from public.product_prices where product_id = 'c0000000-0000-4000-8000-000000000001') = 0,
    'deleting a product left its price history';
end;
$$;

rollback;

\echo 'products RLS tests passed'
