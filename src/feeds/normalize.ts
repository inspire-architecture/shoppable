import { parseMajor } from "@/budget/money";
import { mapCategory } from "./categories";
import type { CsvRecord } from "./csv";
import { parseDimensions } from "./dimensions";
import {
  type FeedAdapter,
  type FeedMarket,
  type FeedProduct,
  MARKET_CURRENCY,
  type RawProduct,
  type Rejection,
} from "./types";

// Turns adapter rows into products the catalogue can trust. Nothing is
// filled in: a value the feed does not state clearly stays unknown, and a
// row that cannot be sold honestly is rejected with its reason.

const MAX_NAME = 300;

const IN_STOCK = new Set(["in stock", "in_stock", "instock", "available", "auf lager", "lieferbar", "verfügbar", "vorrätig"]);
const OUT_OF_STOCK = new Set([
  "out of stock",
  "out_of_stock",
  "outofstock",
  "sold out",
  "ausverkauft",
  "nicht vorrätig",
  "nicht lieferbar",
  "nicht verfügbar",
]);

/** Minor units from a decimal string with a dot and at most two decimals, or null. */
function minorOf(value: string | null, currency: "GBP" | "EUR"): number | null {
  if (value === null) return null;
  try {
    return parseMajor(value.trim(), currency).minor;
  } catch {
    return null;
  }
}

function isHttps(url: string | null): url is string {
  return url !== null && url.startsWith("https://");
}

function availabilityOf(raw: RawProduct): FeedProduct["availability"] {
  if (raw.inStock === "1") return "in-stock";
  if (raw.inStock === "0") return "out-of-stock";
  const status = (raw.stockStatus ?? "").trim().toLowerCase();
  if (IN_STOCK.has(status)) return "in-stock";
  if (OUT_OF_STOCK.has(status)) return "out-of-stock";
  return "unknown";
}

export function normalize(raw: RawProduct, line: number, market: FeedMarket, source: string): FeedProduct | Rejection {
  const id = raw.sourceProductId?.trim() || null;
  const reject = (reason: Rejection["reason"]): Rejection => ({ line, sourceProductId: id, reason });
  if (id === null) return reject("missing-id");
  const name = raw.name?.trim() ?? "";
  if (name === "") return reject("missing-name");

  const currency = MARKET_CURRENCY[market];
  const priceMinor = minorOf(raw.price, currency);
  if (priceMinor === null || priceMinor <= 0) return reject("bad-price");
  if (raw.currency?.trim().toUpperCase() !== currency) return reject("wrong-currency");
  if (!isHttps(raw.productUrl)) return reject("bad-link");
  if (!isHttps(raw.imageUrl)) return reject("no-image");
  const category = mapCategory(raw.categoryTexts);
  if (category === null) return reject("unmapped-category");
  if (raw.merchantId === null) return reject("bad-row");

  const original = minorOf(raw.originalPrice, currency);
  const size = parseDimensions(raw.dimensions);
  return {
    source,
    sourceProductId: id,
    merchantId: raw.merchantId,
    merchantName: raw.merchantName?.trim() || raw.merchantId,
    country: market,
    name: name.slice(0, MAX_NAME),
    category,
    images: [raw.imageUrl],
    priceMinor,
    originalPriceMinor: original !== null && original > priceMinor ? original : null,
    currency,
    widthCm: size.widthCm,
    depthCm: size.depthCm,
    heightCm: size.heightCm,
    colour: raw.colour?.trim() || null,
    availability: availabilityOf(raw),
    deliveryCostMinor: minorOf(raw.deliveryCost, currency),
    productUrl: raw.productUrl,
    affiliateUrl: isHttps(raw.affiliateUrl) ? raw.affiliateUrl : null,
  };
}

/** Validated products and rejections, in feed order. The first row with an id wins. */
export async function* normalizeFeed(
  records: AsyncIterable<CsvRecord>,
  adapter: FeedAdapter,
  market: FeedMarket,
): AsyncGenerator<FeedProduct | Rejection> {
  const seen = new Set<string>();
  for await (const record of records) {
    if ("error" in record) {
      yield { line: record.line, sourceProductId: null, reason: "bad-row" };
      continue;
    }
    const raw = adapter.toRaw(record.fields);
    const id = raw.sourceProductId?.trim();
    if (id) {
      if (seen.has(id)) {
        yield { line: record.line, sourceProductId: id, reason: "duplicate" };
        continue;
      }
      seen.add(id);
    }
    yield normalize(raw, record.line, market, adapter.network);
  }
}
