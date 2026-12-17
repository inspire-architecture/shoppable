// Imports one product feed into the product tables.
//
//   npm run import:feed -- --network awin --market DE --file ./feed.csv.gz [--dry-run] [--force]
//   npm run import:feed -- --network awin --market GB --url-env AWIN_FEED_URL_GB
//
// --url-env names the environment variable that holds the feed URL. The URL
// carries the API key, so it is never printed. See supabase/README.md.
import { createReadStream } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parseArgs, readFeedDbEnv } from "../src/feeds/cli";
import { awinAdapter } from "../src/feeds/awin";
import { maybeGunzip, readCsv } from "../src/feeds/csv";
import { fetchFeed } from "../src/feeds/fetch-feed";
import { normalizeFeed } from "../src/feeds/normalize";
import { planWrites } from "../src/feeds/plan";
import { formatReport } from "../src/feeds/report";
import type { FeedProduct, Rejection } from "../src/feeds/types";
import { applyPlan, supabaseFeedDb } from "../src/feeds/writer";

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2));
  const dbEnv = readFeedDbEnv(process.env);
  if (dbEnv === null && !args.dryRun) {
    console.error("Supabase is not configured (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY). Use --dry-run to check a feed without it.");
    return 1;
  }

  let body: AsyncIterable<Uint8Array>;
  let hosts: string[] = [];
  if (args.file !== null) {
    body = createReadStream(args.file);
  } else {
    const url = process.env[args.urlEnv!]?.trim();
    if (!url) {
      console.error(`The environment variable ${args.urlEnv} is not set.`);
      return 1;
    }
    ({ body, hosts } = await fetchFeed(url));
  }

  const products: FeedProduct[] = [];
  const rejections: Rejection[] = [];
  for await (const r of normalizeFeed(readCsv(maybeGunzip(body), { requireFinalNewline: true }), awinAdapter, args.market)) {
    if ("reason" in r) rejections.push(r);
    else products.push(r);
  }
  const rowsRead = products.length + rejections.length;

  const db = dbEnv === null ? null : supabaseFeedDb(createClient(dbEnv.url, dbEnv.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }));
  const merchantIds = [...new Set(products.map((p) => p.merchantId))];
  const stored = db === null ? [] : await db.loadStored(awinAdapter.network, args.market, merchantIds);
  const known = db === null ? new Set<string>() : await db.knownMerchants(merchantIds);
  const plan = planWrites(products, stored, known, { force: args.force });

  if (!args.dryRun && db !== null && products.length > 0) await applyPlan(db, plan, new Date());
  console.log(formatReport({ rowsRead, plan, rejections, hosts, dryRun: args.dryRun }));
  if (products.length === 0) {
    console.error("No valid products in the feed: nothing was written.");
    return 1;
  }
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    // The message only: never a stack or a request that could hold the feed URL.
    console.error(`Import failed: ${error instanceof Error ? error.message : "unknown error"}`);
    process.exit(1);
  },
);
