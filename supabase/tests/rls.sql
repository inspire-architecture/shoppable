-- Row-level security tests for migrations/0001_accounts.sql, as changed by
-- 0003_payments.sql: since 0003 a signed-in user no longer inserts or updates
-- designs and their items, and no longer reads the bucket; the server does both
-- with the service role. Apply every migration before running it.
--
-- Run with psql against a database that has the migration applied and that
-- you can throw away: a local `supabase start` stack, or plain Postgres
-- prepared with tests/local-stub.sql (see supabase/README.md).
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
--
-- Connect as the database owner (`postgres`). Everything happens in one
-- transaction that is rolled back at the end, so nothing is left behind. The
-- script stops at the first failed assertion; "RLS tests passed" is printed
-- only when all of them hold.
--
-- Two users, Anna and Ben, each get a design with one item and pictures in
-- the bucket. The tests then act as each of them, and as a visitor who is not
-- signed in, the way the API does: by switching to the role `authenticated`
-- or `anon` and setting the JWT claims that auth.uid() reads.

\set ON_ERROR_STOP on

begin;

-- ---------------------------------------------------------------------------
-- Fixtures (as the owner)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@rls.test', '{"full_name": "Anna Test"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ben@rls.test', '{"name": "Ben Test"}');

insert into public.designs (id, user_id, tool_slug, title, photo_path, render_path, total, currency)
values
  ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'interior-design',
   'Anna''s living room',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a0000000-0000-4000-8000-000000000001/photo.jpg',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a0000000-0000-4000-8000-000000000001/render.jpg',
   896, 'GBP'),
  ('b0000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'virtual-staging',
   'Ben''s kitchen',
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b0000000-0000-4000-8000-000000000001/photo.jpg',
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b0000000-0000-4000-8000-000000000001/render.jpg',
   1240, 'EUR');

insert into public.design_items (design_id, position, name, price, quantity, currency, illustrative)
values
  ('a0000000-0000-4000-8000-000000000001', 0, 'Anna''s sofa', 683, 1, 'GBP', true),
  ('b0000000-0000-4000-8000-000000000001', 0, 'Ben''s table', 599, 1, 'EUR', true);

insert into public.usage_events (user_id, tool_slug, kind, model, input_tokens, output_tokens, cost_usd)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'interior-design', 'render', null, null, null, 0.03);
insert into public.page_views (path, visitor_hash, day) values ('/en', 'hash', current_date);
insert into public.link_clicks (user_id, design_id, product_id, url)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000001', 'sofa', 'https://retailer.example/sofa');
insert into public.subscriptions (user_id, plan, status) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'plus', 'active');
insert into public.payments (user_id, provider_ref, amount, currency) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'pay_1', 9, 'EUR');
insert into public.affiliate_orders (network, order_ref, amount, commission, currency) values ('net', 'order_1', 100, 5, 'EUR');

insert into storage.objects (bucket_id, name)
values
  ('designs', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a0000000-0000-4000-8000-000000000001/photo.jpg'),
  ('designs', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a0000000-0000-4000-8000-000000000001/render.jpg'),
  ('designs', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b0000000-0000-4000-8000-000000000001/photo.jpg'),
  ('designs', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b0000000-0000-4000-8000-000000000001/render.jpg');

-- ---------------------------------------------------------------------------
-- 1. The schema itself
-- ---------------------------------------------------------------------------

do $$
declare
  missing text;
  definer boolean;
  config text[];
begin
  -- Row-level security is on for every table of the migration.
  select string_agg(c.relname, ', ') into missing
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname in ('profiles', 'designs', 'design_items', 'usage_events', 'page_views',
                      'link_clicks', 'subscriptions', 'payments', 'affiliate_orders')
    and not c.relrowsecurity;
  assert missing is null, format('row-level security is off for: %s', missing);

  assert (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public'
            and c.relname in ('profiles', 'designs', 'design_items', 'usage_events', 'page_views',
                              'link_clicks', 'subscriptions', 'payments', 'affiliate_orders')) = 9,
    'not all nine tables exist';

  -- The event and billing tables have no policy at all.
  assert not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename in ('usage_events', 'page_views', 'link_clicks', 'subscriptions', 'payments', 'affiliate_orders')
  ), 'an event or billing table has a policy';

  -- No policy anywhere in the migration is for the anon role or for everyone.
  -- The product catalogue from 0002 (merchants, products) is readable by
  -- visitors on purpose; tests/products-rls.sql checks those policies.
  assert not exists (
    select 1 from pg_policies
    where schemaname = 'public' and (roles && array['anon', 'public']::name[])
      and tablename not in ('merchants', 'products')
  ), 'a policy applies to anon or to public';

  -- The trigger function runs as its owner with a fixed search path.
  select p.prosecdef, p.proconfig into definer, config
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'handle_new_user';
  assert definer, 'handle_new_user is not security definer';
  assert config is not null and exists (select 1 from unnest(config) c where c like 'search_path=%'),
    'handle_new_user has no fixed search_path';

  -- The trigger gave both users a profile, with the name the provider sent.
  assert (select display_name from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') = 'Anna Test',
    'Anna has no profile from the trigger';
  assert (select display_name from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') = 'Ben Test',
    'Ben has no profile from the trigger';
  assert (select market from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') = 'GB',
    'the default market is not GB';

  -- The admin views are closed to the API roles.
  assert not has_table_privilege('anon', 'public.admin_daily_usage', 'select'), 'anon can read admin_daily_usage';
  assert not has_table_privilege('anon', 'public.admin_daily_traffic', 'select'), 'anon can read admin_daily_traffic';
  assert not has_table_privilege('anon', 'public.admin_user_totals', 'select'), 'anon can read admin_user_totals';
  assert not has_table_privilege('authenticated', 'public.admin_daily_usage', 'select'), 'authenticated can read admin_daily_usage';
  assert not has_table_privilege('authenticated', 'public.admin_daily_traffic', 'select'), 'authenticated can read admin_daily_traffic';
  assert not has_table_privilege('authenticated', 'public.admin_user_totals', 'select'), 'authenticated can read admin_user_totals';
  assert has_table_privilege('service_role', 'public.admin_user_totals', 'select'), 'service_role cannot read admin_user_totals';
  declare
    view_name text;
  begin
    foreach view_name in array array['admin_daily_pages', 'admin_daily_referrers', 'admin_daily_countries',
                                     'admin_daily_user_usage', 'admin_daily_designs', 'admin_daily_clicks',
                                     'admin_daily_signups']
    loop
      assert not has_table_privilege('anon', format('public.%I', view_name), 'select'),
        format('anon can read %s', view_name);
      assert not has_table_privilege('authenticated', format('public.%I', view_name), 'select'),
        format('authenticated can read %s', view_name);
      assert has_table_privilege('service_role', format('public.%I', view_name), 'select'),
        format('service_role cannot read %s', view_name);
    end loop;
  end;

  -- The bucket is private.
  assert (select not public from storage.buckets where id = 'designs'), 'the designs bucket is public or missing';
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Anna, signed in
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}', true);
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

do $$
declare
  n int;
  anna constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  ben constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  anna_design constant uuid := 'a0000000-0000-4000-8000-000000000001';
  ben_design constant uuid := 'b0000000-0000-4000-8000-000000000001';
begin
  assert auth.uid() = anna, 'the test is not acting as Anna';

  -- Reads: her own rows, and nothing of Ben's.
  assert (select count(*) from public.profiles) = 1, 'Anna sees a profile that is not hers';
  assert (select count(*) from public.profiles where id = ben) = 0, 'Anna sees Ben''s profile';
  assert (select count(*) from public.designs) = 1, 'Anna sees a design that is not hers';
  assert (select count(*) from public.designs where id = ben_design) = 0, 'Anna sees Ben''s design';
  assert (select count(*) from public.design_items) = 1, 'Anna sees items that are not hers';
  assert (select count(*) from public.design_items where design_id = ben_design) = 0, 'Anna sees Ben''s items';

  -- Writes to Ben's rows change nothing.
  begin
    update public.designs set title = 'taken over' where id = ben_design;
    raise exception 'TEST FAILED: Anna updated a design';
  exception when insufficient_privilege then null;
  end;

  delete from public.designs where id = ben_design;
  get diagnostics n = row_count;
  assert n = 0, 'Anna deleted Ben''s design';

  begin
    update public.design_items set name = 'taken over' where design_id = ben_design;
    raise exception 'TEST FAILED: Anna updated items';
  exception when insufficient_privilege then null;
  end;

  delete from public.design_items where design_id = ben_design;
  get diagnostics n = row_count;
  assert n = 0, 'Anna deleted Ben''s items';

  update public.profiles set display_name = 'taken over' where id = ben;
  get diagnostics n = row_count;
  assert n = 0, 'Anna updated Ben''s profile';

  delete from public.profiles where id = ben;
  get diagnostics n = row_count;
  assert n = 0, 'Anna deleted Ben''s profile';

  -- Writes in Ben's name are refused.
  begin
    insert into public.designs (user_id, tool_slug, title) values (ben, 'interior-design', 'planted');
    raise exception 'TEST FAILED: Anna inserted a design for Ben';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.design_items (design_id, position, name) values (ben_design, 9, 'planted');
    raise exception 'TEST FAILED: Anna inserted an item into Ben''s design';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.profiles (id, display_name) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'planted');
    raise exception 'TEST FAILED: Anna inserted a profile for somebody else';
  exception when insufficient_privilege or foreign_key_violation then null;
  end;

  -- She cannot hand her own rows to Ben either.
  begin
    update public.designs set user_id = ben where id = anna_design;
    raise exception 'TEST FAILED: Anna moved her design to Ben';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.design_items set design_id = ben_design where design_id = anna_design;
    raise exception 'TEST FAILED: Anna moved her item into Ben''s design';
  exception when insufficient_privilege then null;
  end;

  -- Her own designs: only the server writes them (0003), so that she cannot
  -- mark one as paid. She may still update her profile.
  begin
    insert into public.designs (id, user_id, tool_slug, title)
    values ('a0000000-0000-4000-8000-000000000002', anna, 'style-transfer', 'Second design');
    raise exception 'TEST FAILED: Anna inserted a design';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.designs set title = 'Renamed' where id = anna_design;
    raise exception 'TEST FAILED: Anna updated her own design';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.design_items (design_id, position, name) values (anna_design, 9, 'A lamp');
    raise exception 'TEST FAILED: Anna inserted an item into her own design';
  exception when insufficient_privilege then null;
  end;
  update public.profiles set display_name = 'Anna L.', market = 'DE' where id = anna;
  get diagnostics n = row_count;
  assert n = 1, 'Anna could not update her own profile';

  -- A market the site does not have is refused by the table itself.
  begin
    update public.profiles set market = 'FR' where id = anna;
    raise exception 'TEST FAILED: a profile took the market FR';
  exception when check_violation then null;
  end;
end;
$$;

-- The event and billing tables and the admin views are closed to her.
do $$
declare
  name text;
begin
  foreach name in array array['usage_events', 'page_views', 'link_clicks', 'subscriptions', 'payments',
                              'affiliate_orders', 'admin_daily_usage', 'admin_daily_traffic', 'admin_user_totals',
                              'admin_daily_pages', 'admin_daily_referrers', 'admin_daily_countries',
                              'admin_daily_user_usage', 'admin_daily_designs', 'admin_daily_clicks',
                              'admin_daily_signups']
  loop
    begin
      execute format('select count(*) from public.%I', name);
      raise exception 'TEST FAILED: a signed-in user can read %', name;
    exception when insufficient_privilege then null;
    end;
  end loop;

  begin
    insert into public.usage_events (user_id, kind, cost_usd) values (auth.uid(), 'render', 0);
    raise exception 'TEST FAILED: a signed-in user wrote a usage event';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.subscriptions (user_id, plan, status) values (auth.uid(), 'plus', 'active');
    raise exception 'TEST FAILED: a signed-in user gave themselves a subscription';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.payments (user_id, provider_ref, amount) values (auth.uid(), 'forged', 1);
    raise exception 'TEST FAILED: a signed-in user wrote a payment';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Storage: since 0003 she reads no object, not even her own (the server
-- serves her pictures and decides their size); she cannot add, change or
-- remove any object either.
do $$
declare
  n int;
begin
  assert (select count(*) from storage.objects where bucket_id = 'designs') = 0,
    'Anna reads pictures straight from the bucket';

  begin
    insert into storage.objects (bucket_id, name)
    values ('designs', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/planted/render.jpg');
    raise exception 'TEST FAILED: a signed-in user uploaded straight into the bucket';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into storage.objects (bucket_id, name)
    values ('designs', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/planted/render.jpg');
    raise exception 'TEST FAILED: Anna uploaded into Ben''s folder';
  exception when insufficient_privilege then null;
  end;

  delete from storage.objects where bucket_id = 'designs';
  get diagnostics n = row_count;
  assert n = 0, 'a signed-in user deleted pictures from the bucket';

  update storage.objects set name = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/moved.jpg' where bucket_id = 'designs';
  get diagnostics n = row_count;
  assert n = 0, 'a signed-in user renamed pictures in the bucket';
end;
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 3. Ben, signed in: the mirror image
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}', true);
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);

do $$
begin
  assert auth.uid() = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'the test is not acting as Ben';
  assert (select count(*) from public.designs) = 1, 'Ben sees a design that is not his';
  assert (select title from public.designs) = 'Ben''s kitchen', 'Ben''s design was changed by Anna';
  assert (select count(*) from public.designs where id = 'a0000000-0000-4000-8000-000000000001') = 0,
    'Ben sees Anna''s design';
  assert (select name from public.design_items) = 'Ben''s table', 'Ben''s items were changed by Anna';
  assert (select display_name from public.profiles) = 'Ben Test', 'Ben''s profile was changed by Anna';
  assert (select count(*) from storage.objects where bucket_id = 'designs') = 0,
    'Ben reads pictures straight from the bucket';
end;
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 4. A visitor who is not signed in
-- ---------------------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select set_config('request.jwt.claim.sub', '', true);

do $$
declare
  name text;
begin
  foreach name in array array['profiles', 'designs', 'design_items', 'usage_events', 'page_views', 'link_clicks',
                              'subscriptions', 'payments', 'affiliate_orders',
                              'admin_daily_usage', 'admin_daily_traffic', 'admin_user_totals',
                              'admin_daily_pages', 'admin_daily_referrers', 'admin_daily_countries',
                              'admin_daily_user_usage', 'admin_daily_designs', 'admin_daily_clicks',
                              'admin_daily_signups']
  loop
    begin
      execute format('select count(*) from public.%I', name);
      raise exception 'TEST FAILED: a visitor who is not signed in can read %', name;
    exception when insufficient_privilege then null;
    end;
  end loop;

  begin
    insert into public.designs (user_id, tool_slug) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'interior-design');
    raise exception 'TEST FAILED: a visitor who is not signed in wrote a design';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.page_views (path) values ('/forged');
    raise exception 'TEST FAILED: a visitor who is not signed in wrote a page view';
  exception when insufficient_privilege then null;
  end;

  assert (select count(*) from storage.objects where bucket_id = 'designs') = 0,
    'a visitor who is not signed in sees pictures in the bucket';
end;
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 5. The service role sees everything, as the server needs
-- ---------------------------------------------------------------------------

set local role service_role;

do $$
begin
  assert (select count(*) from public.designs) = 2, 'the service role does not see both designs';
  assert (select count(*) from public.usage_events) = 1, 'the service role does not see the usage event';
  assert (select count(*) from public.admin_user_totals where email like '%@rls.test') = 2,
    'the service role does not see both users in admin_user_totals';
  assert (select designs from public.admin_user_totals where email = 'anna@rls.test') = 1,
    'admin_user_totals does not count Anna''s design';
  assert (select events from public.admin_daily_usage where kind = 'render' limit 1) = 1,
    'admin_daily_usage does not count the render';
  assert (select views from public.admin_daily_traffic where day = current_date) >= 1,
    'admin_daily_traffic does not count the page view';
  assert (select unpriced from public.admin_daily_usage where kind = 'render' limit 1) = 0,
    'admin_daily_usage counts a render as a model turn without a price';
  assert (select coalesce(sum(views), 0) from public.admin_daily_pages where day = current_date) >= 1,
    'admin_daily_pages does not count the page view';
  assert (select coalesce(sum(views), 0) from public.admin_daily_countries where day = current_date) >= 1,
    'admin_daily_countries does not count the page view';
  assert (select coalesce(sum(renders), 0) from public.admin_daily_user_usage) = 1,
    'admin_daily_user_usage does not count the render';
  assert (select coalesce(sum(designs), 0) from public.admin_daily_designs) = 2,
    'admin_daily_designs does not count both designs';
  assert (select coalesce(sum(signups), 0) from public.admin_daily_signups) >= 2,
    'admin_daily_signups does not count both users';
  assert (select count(*) from public.admin_daily_clicks) >= 0, 'admin_daily_clicks cannot be read';
  assert (select count(*) from public.admin_daily_referrers) >= 0, 'admin_daily_referrers cannot be read';
end;
$$;

reset role;

-- ---------------------------------------------------------------------------
-- 6. Deleting an account
-- ---------------------------------------------------------------------------

delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

do $$
begin
  assert (select count(*) from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') = 0,
    'the profile outlived the account';
  assert (select count(*) from public.designs where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') = 0,
    'designs outlived the account';
  assert (select count(*) from public.design_items where design_id = 'a0000000-0000-4000-8000-000000000001') = 0,
    'design items outlived the account';
  -- Events stay, without the user.
  assert (select count(*) from public.usage_events where tool_slug = 'interior-design' and user_id is null) = 1,
    'the usage event did not stay with a null user';
  assert (select count(*) from public.link_clicks where product_id = 'sofa' and user_id is null and design_id is null) = 1,
    'the link click did not stay with a null user and design';
  -- Ben is untouched.
  assert (select count(*) from public.designs where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') = 1,
    'deleting Anna removed Ben''s design';
  assert (select count(*) from public.subscriptions where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') = 1,
    'deleting Anna removed Ben''s subscription';
end;
$$;

rollback;

\echo 'RLS tests passed'
