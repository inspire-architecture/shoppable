import "server-only";
import type { z } from "zod";
import { isSameOrigin } from "@/auth/same-origin";
import { loadCatalog } from "@/catalog/live";
import { siteConfig } from "@/config/site";
import type { CountryCode } from "@/markets/countries";
import { toCandidate } from "./from-catalog";
import { type Currency, parseMajor } from "./money";
import type { PackagesRequest } from "./schema";
import type { Brief, Candidate, Exclusion } from "./types";

// Shared by the two budget routes: reading the request, checking the market,
// and loading products by id on the server. Prices never come from the
// browser.

const MAX_BODY_BYTES = 64 * 1024;

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** The parsed request, or the response to send instead. */
export async function readRequest<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ data: z.infer<S> } | { response: Response }> {
  if (!isSameOrigin(request)) {
    return { response: json({ error: "forbidden" }, 403) };
  }
  const announced = Number(request.headers.get("content-length"));
  if (Number.isFinite(announced) && announced > MAX_BODY_BYTES) {
    return { response: json({ error: "invalid-request" }, 400) };
  }
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) {
      return { response: json({ error: "invalid-request" }, 400) };
    }
    body = JSON.parse(text);
  } catch {
    return { response: json({ error: "invalid-request" }, 400) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      response: json(
        {
          error: "invalid-request",
          issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
        400,
      ),
    };
  }
  return { data: parsed.data };
}

/** Whether the catalogue has products for this country in this currency. */
export function servesMarket(country: string, currency: string): boolean {
  return siteConfig.markets.some((m) => m.country === country && m.currency === currency);
}

export function toBrief(r: PackagesRequest): Brief {
  return {
    budget: parseMajor(r.budget, r.currency as Currency),
    reserveBasisPoints: r.reserveBasisPoints,
    country: r.country as CountryCode,
    roomType: r.roomType,
    required: r.required,
    optional: r.optional,
    preserved: r.preserved,
    wallLengthCm: r.wallLengthCm,
  };
}

/**
 * Loads the requested products from the market's catalogue; ids it lacks are
 * reported, not guessed. Call it only for a market `servesMarket` accepted.
 */
export async function loadCandidates(r: PackagesRequest): Promise<{ candidates: Candidate[]; unknown: Exclusion[] }> {
  const catalog = await loadCatalog(r.country === "DE" ? "DE" : "GB");
  const candidates: Candidate[] = [];
  const unknown: Exclusion[] = [];
  for (const id of r.productIds) {
    const product = catalog.get(id);
    if (product === undefined) {
      unknown.push({ productId: id, reason: "unknown-product" });
    } else {
      candidates.push(toCandidate(product, r.scores[id]));
    }
  }
  return { candidates, unknown };
}
