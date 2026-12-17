import { createHash, createHmac } from "node:crypto";

// The rules of the site's own page-view count. It is cookieless: a visitor is
// told apart for one day only, by a hash that cannot be turned back into an
// address and that is different tomorrow. No IP address is ever stored.

const BOT =
  /bot\b|bot[/;) ]|crawl|spider|slurp|preview|fetch|monitor|headless|lighthouse|pagespeed|pingdom|uptime|curl|wget|python|java\/|go-http|okhttp|axios|node|httpclient|scrapy|facebookexternalhit|whatsapp|telegram|discord|slack|embedly|inspection|gptbot|chatgpt|oai-|claude|anthropic|perplexity|bytespider|ahrefs|semrush|mj12|dotbot|yandex|baidu|duckduck|applebot|bingbot|googlebot|adsbot|feedfetcher|archive\.org|scan/i;

/** Whether a user agent is a robot, a link preview or a script. None at all counts as one. */
export function isBot(userAgent: string | null | undefined): boolean {
  const agent = userAgent?.trim() ?? "";
  return agent === "" || agent.length > 600 || BOT.test(agent);
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Paths that are never counted: the admin panel and every API route. */
export function isUntrackedPath(path: string): boolean {
  return /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:admin|api|auth|go)(?:\/|$)/i.test(path);
}

/**
 * A path as it is stored: the path only (no query string, no fragment), with
 * any id in it replaced, so that no row can point at one person's design.
 * Null for anything that is not a plain path of this site or is not counted.
 */
export function trackedPath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) {
    return null;
  }
  const path = raw.split(/[?#]/, 1)[0];
  if (!/^\/[A-Za-z0-9\-._~%/]*$/.test(path) || path.includes("//") || isUntrackedPath(path)) {
    return null;
  }
  const clean = path.replace(UUID, ":id").replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

/**
 * The host of the page the visitor came from, and nothing more of that
 * address. Null when there is none, when it is not a web address, and when it
 * is this site itself.
 */
export function referrerHost(raw: unknown, ownHosts: readonly string[]): string | null {
  if (typeof raw !== "string" || raw === "" || raw.length > 2000 || !URL.canParse(raw)) {
    return null;
  }
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const own = ownHosts.map((name) => name.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, ""));
  return host === "" || host.length > 255 || own.includes(host) ? null : host;
}

/** The two-letter country the host's edge worked out, or null. */
export function countryOf(raw: string | null | undefined): string | null {
  const code = raw?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : null;
}

/**
 * The salt of one UTC day, derived from the server's secret. It cannot be
 * worked out without the secret, and yesterday's cannot be worked out from
 * today's.
 */
export function dailySalt(secret: string, day: string): string {
  return createHmac("sha256", secret).update(`visitor-salt:${day}`).digest("hex");
}

/**
 * The hash that tells one visitor from another for one day: SHA-256 of the IP
 * address, the user agent and the day's salt. Only the hash is kept. Null
 * when there is no secret to derive a salt from or no address to hash: a hash
 * without a salt could be guessed back into an address.
 */
export function visitorHash(input: {
  ip: string | null;
  userAgent: string;
  /** The UTC day, YYYY-MM-DD. */
  day: string;
  secret: string | null;
}): string | null {
  if (input.secret === null || input.secret === "" || input.ip === null || input.ip === "") {
    return null;
  }
  return createHash("sha256")
    .update(`${input.ip}\n${input.userAgent}\n${dailySalt(input.secret, input.day)}`)
    .digest("hex");
}

/** The visitor's address as the host's proxy reports it. Used for the hash only. */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ip = forwarded !== "" ? forwarded : (headers.get("x-real-ip")?.trim() ?? "");
  return ip !== "" && ip.length <= 64 ? ip : null;
}
