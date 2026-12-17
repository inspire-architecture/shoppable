import type { FeedMarket } from "./types";

// The import command's arguments and database settings. This runs under
// tsx outside Next, so it reads the environment itself rather than through
// src/auth/env.ts, which is marked server-only.

export type ImportArgs = {
  network: "awin";
  market: FeedMarket;
  file: string | null;
  urlEnv: string | null;
  dryRun: boolean;
  force: boolean;
};

export function parseArgs(argv: string[]): ImportArgs {
  const values: Record<string, string> = {};
  const flags = new Set<string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run" || a === "--force") flags.add(a);
    else if (["--network", "--market", "--file", "--url-env"].includes(a) && i + 1 < argv.length) values[a] = argv[++i];
    else throw new Error(`unknown option ${a.startsWith("--") ? a : "(value)"}`);
  }
  if (values["--network"] !== "awin") throw new Error("--network must be awin");
  const market = (values["--market"] ?? "").toUpperCase();
  if (market !== "GB" && market !== "DE") throw new Error("--market must be GB or DE");
  const file = values["--file"] ?? null;
  const urlEnv = values["--url-env"] ?? null;
  if ((file === null) === (urlEnv === null)) throw new Error("give exactly one of --file or --url-env");
  return { network: "awin", market, file, urlEnv, dryRun: flags.has("--dry-run"), force: flags.has("--force") };
}

export function readFeedDbEnv(env: Record<string, string | undefined>): { url: string; serviceRoleKey: string } | null {
  const rawUrl = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (rawUrl === "" || key === "" || !URL.canParse(rawUrl)) return null;
  const url = new URL(rawUrl);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
  return { url: url.origin, serviceRoleKey: key };
}
