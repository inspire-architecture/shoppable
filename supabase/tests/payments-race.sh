#!/usr/bin/env bash
# Two webhooks fulfilling the same order at once, and two renders using a
# project's last design at once: in each pair exactly one must win.
#
# Run against a throwaway database with migrations 0001 to 0003 applied
# (see supabase/README.md). PSQL is the psql command line to use:
#
#   PSQL='psql postgresql://postgres@localhost:54322/postgres' bash supabase/tests/payments-race.sh
#
# It commits its fixtures and removes them again at the end.
set -euo pipefail
PSQL=${PSQL:-psql}
run() { $PSQL -X -q -t -A -v ON_ERROR_STOP=1 -c "$1"; }

USER_ID=cccccccc-cccc-4ccc-8ccc-cccccccccccc
ORDER=00000000-0000-4000-8000-0000000000c1
D1=c0000000-0000-4000-8000-000000000001
D2=c0000000-0000-4000-8000-000000000002

cleanup() { run "delete from public.payments where order_id = '$ORDER'; delete from public.projects where order_id = '$ORDER'; delete from public.orders where id = '$ORDER'; delete from auth.users where id = '$USER_ID';" >/dev/null; }
trap cleanup EXIT
cleanup

run "insert into auth.users (id, email) values ('$USER_ID', 'race@pay.test');
     insert into public.designs (id, user_id, tool_slug, title, total, currency, preview) values
       ('$D1', '$USER_ID', 'interior-design', 'a', 1, 'EUR', true),
       ('$D2', '$USER_ID', 'interior-design', 'b', 1, 'EUR', true);
     insert into public.orders (id, user_id, customer_email, package_code, currency, amount_minor, status,
                                consent_at, consent_version, stripe_session_id)
     values ('$ORDER', '$USER_ID', 'race@pay.test', 'basic', 'EUR', 490, 'pending', now(), '2026-12-17', 'cs_race');" >/dev/null

fulfil="select public.fulfil_order('$ORDER', 'cs_race', 'pi_race', 490, 'EUR')"
run "$fulfil" > /tmp/race-f1 & run "$fulfil" > /tmp/race-f2 & wait
echo "fulfil: $(sort /tmp/race-f1 /tmp/race-f2 | tr '\n' ' ')"
echo "projects: $(run "select count(*) from public.projects where order_id = '$ORDER'") payments: $(run "select count(*) from public.payments where order_id = '$ORDER'")"

PROJECT=$(run "select id from public.projects where order_id = '$ORDER'")
run "select public.attach_design('$PROJECT', '$USER_ID', '$D1', 'Hall')" > /tmp/race-a1 &
run "select public.attach_design('$PROJECT', '$USER_ID', '$D2', 'Hall')" > /tmp/race-a2 & wait
echo "attach: $(sort /tmp/race-a1 /tmp/race-a2 | tr '\n' ' ')"
echo "designs_used: $(run "select designs_used from public.projects where id = '$PROJECT'") attached: $(run "select count(*) from public.designs where project_id = '$PROJECT'")"
rm -f /tmp/race-f1 /tmp/race-f2 /tmp/race-a1 /tmp/race-a2
