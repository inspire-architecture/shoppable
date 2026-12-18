-- Tests for migrations/0003_payments.sql: the payment functions and who may
-- touch the billing tables.
--
-- Run with psql against a throwaway database that has migrations 0001 to 0003
-- applied (a local `supabase start` stack, or plain Postgres prepared with
-- tests/local-stub.sql; see supabase/README.md):
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/payments.sql
--
-- Connect as the database owner. Everything runs in one transaction that is
-- rolled back, and the script stops at the first failed assertion.
-- "payments check: ok" is printed only when all of them hold.

\set ON_ERROR_STOP on

begin;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@pay.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ben@pay.test');

-- Anna's free previews d1..d6, Ben's preview d9.
insert into public.designs (id, user_id, tool_slug, title, render_path, total, currency, preview)
select ('d0000000-0000-4000-8000-00000000000' || n)::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
       'interior-design', 'Room ' || n,
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/d0000000-0000-4000-8000-00000000000' || n || '/render.jpg',
       100, 'EUR', true
from generate_series(1, 6) as n;
insert into public.designs (id, user_id, tool_slug, title, render_path, total, currency, preview)
values ('d0000000-0000-4000-8000-000000000009', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'interior-design',
        'Ben', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/d0000000-0000-4000-8000-000000000009/render.jpg',
        100, 'EUR', true);

insert into storage.objects (bucket_id, name) values
  ('designs', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/d0000000-0000-4000-8000-000000000001/render.jpg');

-- Orders: o1 basic unlocking d1; o2 for a wrong amount; o3 for a wrong
-- session; o4 expired before it was paid; o5 basic; o6 smart; o7 Ben's basic.
insert into public.orders
  (id, user_id, customer_email, package_code, currency, locale, amount_minor, design_id, status,
   consent_at, consent_version, stripe_session_id)
values
  ('00000000-0000-4000-8000-0000000000a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@pay.test', 'basic', 'EUR', 'de', 490,
   'd0000000-0000-4000-8000-000000000001', 'pending', now(), '2026-12-17', 'cs_1'),
  ('00000000-0000-4000-8000-0000000000a2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@pay.test', 'smart', 'EUR', 'en', 990,
   null, 'pending', now(), '2026-12-17', 'cs_2'),
  ('00000000-0000-4000-8000-0000000000a3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@pay.test', 'basic', 'EUR', 'en', 490,
   null, 'pending', now(), '2026-12-17', 'cs_3'),
  ('00000000-0000-4000-8000-0000000000a4', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@pay.test', 'basic', 'EUR', 'en', 490,
   null, 'expired', now(), '2026-12-17', 'cs_4'),
  ('00000000-0000-4000-8000-0000000000a5', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@pay.test', 'basic', 'EUR', 'en', 490,
   null, 'pending', now(), '2026-12-17', 'cs_5'),
  ('00000000-0000-4000-8000-0000000000a6', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'anna@pay.test', 'smart', 'EUR', 'en', 990,
   null, 'pending', now(), '2026-12-17', 'cs_6'),
  ('00000000-0000-4000-8000-0000000000a7', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ben@pay.test', 'basic', 'EUR', 'en', 490,
   null, 'pending', now(), '2026-12-17', 'cs_7');

do $$
declare
  anna constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  ben constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  p1 uuid; p5 uuid; p6 uuid; p7 uuid;
  r text;
  n int;
begin
  -- The seeded prices.
  select count(*) into n from public.package_prices
  where (package_code, currency, amount_minor, active) in
        (('basic', 'EUR', 490, true), ('smart', 'EUR', 990, true), ('complete', 'EUR', 2490, true));
  assert n = 3, 'the three EUR prices are seeded';
  select count(*) into n from public.package_prices where currency = 'GBP';
  assert n = 0, 'no GBP prices are seeded';

  -- Fulfilling once, then again.
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a1', 'cs_1', 'pi_1', 490, 'EUR');
  assert r = 'fulfilled', 'o1 is fulfilled, got ' || r;
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a1', 'cs_1', 'pi_1', 490, 'EUR');
  assert r = 'already', 'o1 a second time is already done, got ' || r;
  select count(*) into n from public.projects where order_id = '00000000-0000-4000-8000-0000000000a1';
  assert n = 1, 'o1 has one project';
  select count(*) into n from public.payments
  where order_id = '00000000-0000-4000-8000-0000000000a1' and amount = 4.90 and currency = 'EUR' and provider_ref = 'pi_1';
  assert n = 1, 'o1 has one payment of 4.90 EUR';
  select status into r from public.orders where id = '00000000-0000-4000-8000-0000000000a1';
  assert r = 'paid', 'o1 is paid';

  -- The preview the customer liked is unlocked with the first right.
  select id into p1 from public.projects where order_id = '00000000-0000-4000-8000-0000000000a1';
  select count(*) into n from public.projects
  where id = p1 and designs_used = 1 and designs_total = 1 and rooms_total = 1
    and not budget_breakdown and not home_list and status = 'active' and user_id = anna;
  assert n = 1, 'the basic project has the basic rights and one design used';
  select count(*) into n from public.designs
  where id = 'd0000000-0000-4000-8000-000000000001' and project_id = p1 and room = 'Raum 1' and not preview;
  assert n = 1, 'd1 is attached to the project as Raum 1 and is no longer a preview';
  select count(*) into n from public.project_rooms
  where project_id = p1 and room = 'Raum 1' and chosen_design_id = 'd0000000-0000-4000-8000-000000000001';
  assert n = 1, 'd1 is the chosen design of its room';

  -- A wrong amount fails the order and grants nothing.
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a2', 'cs_2', 'pi_2', 900, 'EUR');
  assert r = 'mismatch', 'o2 with a wrong amount is a mismatch, got ' || r;
  select count(*) into n from public.orders
  where id = '00000000-0000-4000-8000-0000000000a2' and status = 'failed' and stripe_payment_intent = 'pi_2';
  assert n = 1, 'o2 is failed and keeps its payment intent for a refund';
  select count(*) into n from public.projects where order_id = '00000000-0000-4000-8000-0000000000a2';
  assert n = 0, 'o2 has no project';
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a6', 'cs_6', 'pi_6x', 990, 'GBP');
  assert r = 'mismatch', 'a wrong currency is a mismatch, got ' || r;
  update public.orders set status = 'pending', stripe_payment_intent = null
  where id = '00000000-0000-4000-8000-0000000000a6';

  -- A session that is not the order's, and an order that does not exist.
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a3', 'cs_other', 'pi_3', 490, 'EUR');
  assert r = 'missing', 'a foreign session is missing, got ' || r;
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000ff', 'cs_3', 'pi_3', 490, 'EUR');
  assert r = 'missing', 'an unknown order is missing, got ' || r;

  -- An async payment that succeeds after the session expired.
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a4', 'cs_4', 'pi_4', 490, 'EUR');
  assert r = 'fulfilled', 'an expired order can still be fulfilled, got ' || r;

  -- attach_design and check_project.
  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a5', 'cs_5', 'pi_5', 490, 'EUR');
  assert r = 'fulfilled', 'o5 is fulfilled';
  select id into p5 from public.projects where order_id = '00000000-0000-4000-8000-0000000000a5';
  assert public.check_project(p5, anna, 'Kitchen') = 'ok', 'check_project allows a new room';
  assert public.check_project(p5, ben, 'Kitchen') = 'unavailable', 'check_project refuses another user';
  r := public.attach_design(p5, anna, 'd0000000-0000-4000-8000-000000000009', 'Kitchen');
  assert r = 'no-design', 'Ben''s design cannot go into Anna''s project, got ' || r;
  r := public.attach_design(p5, anna, 'd0000000-0000-4000-8000-000000000001', 'Kitchen');
  assert r = 'no-design', 'a design already in a project cannot be attached again, got ' || r;
  r := public.attach_design(p5, anna, 'd0000000-0000-4000-8000-000000000002', '  Kitchen  ');
  assert r = 'ok', 'd2 is attached, got ' || r;
  select count(*) into n from public.designs where id = 'd0000000-0000-4000-8000-000000000002' and room = 'Kitchen';
  assert n = 1, 'the room name is trimmed';
  r := public.attach_design(p5, anna, 'd0000000-0000-4000-8000-000000000003', 'Kitchen');
  assert r = 'used-up', 'a basic project has one design, got ' || r;
  assert public.check_project(p5, anna, 'Kitchen') = 'used-up', 'check_project sees it used up';

  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a6', 'cs_6', 'pi_6', 990, 'EUR');
  assert r = 'fulfilled', 'o6 is fulfilled';
  select id into p6 from public.projects where order_id = '00000000-0000-4000-8000-0000000000a6';
  r := public.attach_design(p6, anna, 'd0000000-0000-4000-8000-000000000003', 'Living room');
  assert r = 'ok', 'the first room of a smart project, got ' || r;
  r := public.attach_design(p6, anna, 'd0000000-0000-4000-8000-000000000004', 'Bedroom');
  assert r = 'rooms', 'a smart project has one room, got ' || r;
  assert public.check_project(p6, anna, 'Bedroom') = 'rooms', 'check_project refuses a second room';
  r := public.attach_design(p6, anna, 'd0000000-0000-4000-8000-000000000004', 'Living room');
  assert r = 'ok', 'a variation in the same room, got ' || r;
  select count(*) into n from public.project_rooms
  where project_id = p6 and room = 'Living room' and chosen_design_id = 'd0000000-0000-4000-8000-000000000004';
  assert n = 1, 'the latest design is the chosen one';

  r := public.fulfil_order('00000000-0000-4000-8000-0000000000a7', 'cs_7', 'pi_7', 490, 'EUR');
  select id into p7 from public.projects where order_id = '00000000-0000-4000-8000-0000000000a7';
  r := public.attach_design(p7, anna, 'd0000000-0000-4000-8000-000000000005', 'Hall');
  assert r = 'unavailable', 'Anna cannot use Ben''s project, got ' || r;

  -- Refunds: partial, the same again, then full.
  select result, previous_minor into r, n from public.record_refund('00000000-0000-4000-8000-0000000000a6', 300);
  assert r = 'partially_refunded' and n = 0, 'a partial refund, got ' || r;
  select count(*) into n from public.projects where id = p6 and designs_total = 2 and designs_used = 2 and status = 'active';
  assert n = 1, 'a partial refund removes the unused rights only';
  select result into r from public.record_refund('00000000-0000-4000-8000-0000000000a6', 300);
  assert r = 'unchanged', 'the same refund again changes nothing, got ' || r;
  select result, previous_minor into r, n from public.record_refund('00000000-0000-4000-8000-0000000000a6', 990);
  assert r = 'refunded' and n = 300, 'a full refund, after 3.00 already refunded, got ' || r;
  select count(*) into n from public.orders
  where id = '00000000-0000-4000-8000-0000000000a6' and status = 'refunded' and refunded_minor = 990 and refunded_at is not null;
  assert n = 1, 'the order is refunded';
  select status into r from public.projects where id = p6;
  assert r = 'revoked', 'a full refund revokes the project';
  assert public.check_project(p6, anna, 'Living room') = 'unavailable', 'a revoked project is unavailable';
  select result into r from public.record_refund('00000000-0000-4000-8000-0000000000ff', 100);
  assert r = 'missing', 'a refund for an unknown order, got ' || r;

  -- Disputes.
  assert public.set_project_status('00000000-0000-4000-8000-0000000000a4', 'revoked', false), 'a dispute revokes';
  assert public.set_project_status('00000000-0000-4000-8000-0000000000a4', 'active', true), 'a won dispute restores';
  assert not public.set_project_status('00000000-0000-4000-8000-0000000000a6', 'active', true),
    'a refunded order''s project is not restored';
end;
$$;

-- 0001 is meant to be run again without harm: doing so after 0003 must not
-- reopen what 0003 closed. Run it again here, before the customer's checks.
\ir ../migrations/0001_accounts.sql

-- A picture made with a paid project is recorded as its own kind of usage.
do $$
declare n int;
begin
  insert into public.usage_events (user_id, tool_slug, kind, cost_usd)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'interior-design', 'project-render', 0.03);
  select renders into n from public.admin_daily_user_usage
  where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and day = (now() at time zone 'utc')::date;
  assert n = 1, 'the admin view counts a project render as a render';
end;
$$;

-- What a signed-in customer may do with their own session.
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

do $$
declare
  n int;
  denied boolean;
begin
  select count(*) into n from public.designs;
  assert n > 0, 'Anna still reads her own designs';

  denied := false;
  begin
    insert into public.designs (user_id, tool_slug, title, render_path, total, currency, preview)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'interior-design', 'forged',
            'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/d0000000-0000-4000-8000-000000000006/render.jpg', 1, 'EUR', false);
  exception when insufficient_privilege then denied := true;
  end;
  assert denied, 'a customer cannot insert a design';

  denied := false;
  begin
    update public.designs set preview = false where id = 'd0000000-0000-4000-8000-000000000006';
  exception when insufficient_privilege then denied := true;
  end;
  assert denied, 'a customer cannot update a design';

  denied := false;
  begin
    perform 1 from public.orders;
  exception when insufficient_privilege then denied := true;
  end;
  assert denied, 'a customer cannot read orders';

  denied := false;
  begin
    perform 1 from public.projects;
  exception when insufficient_privilege then denied := true;
  end;
  assert denied, 'a customer cannot read projects';

  denied := false;
  begin
    perform 1 from public.package_prices;
  exception when insufficient_privilege then denied := true;
  end;
  assert denied, 'a customer cannot read prices directly';

  denied := false;
  begin
    perform public.attach_design(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                                 'd0000000-0000-4000-8000-000000000006', 'x');
  exception when insufficient_privilege then denied := true;
  end;
  assert denied, 'a customer cannot call the payment functions';

  select count(*) into n from storage.objects
  where name = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/d0000000-0000-4000-8000-000000000001/render.jpg';
  assert n = 0, 'a customer cannot read their pictures straight from storage';

  -- Deleting a design stays the customer's right.
  delete from public.designs where id = 'd0000000-0000-4000-8000-000000000006';
  get diagnostics n = row_count;
  assert n = 1, 'a customer can still delete their own design';
end;
$$;

reset role;

-- Deleting an account keeps its orders, payments and projects.
do $$
declare n int;
begin
  delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  select count(*) into n from public.orders where customer_email = 'anna@pay.test' and user_id is null;
  assert n = 6, 'Anna''s orders survive with no user';
  select count(*) into n from public.projects where order_id = '00000000-0000-4000-8000-0000000000a1' and user_id is null;
  assert n = 1, 'her projects survive with no user';
  select count(*) into n from public.payments where order_id = '00000000-0000-4000-8000-0000000000a1';
  assert n = 1, 'her payments survive';
end;
$$;

\echo 'payments check: ok'

rollback;
