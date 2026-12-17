import { parseMajor } from "@/budget/money";
import type { Currency, StoredDesignWithItems, StoredItem } from "@/designs/types";
import type { Locale } from "@/i18n/locales";

// What a project's chosen designs cost, room by room, in minor units, and the
// shopping list of the whole home as a spreadsheet file.

export type ChosenDesign = { room: string; design: StoredDesignWithItems };

export type Breakdown = {
  currency: Currency;
  totalMinor: number;
  rooms: { room: string; totalMinor: number; byCategory: { category: string; totalMinor: number }[] }[];
};

function lineMinor(item: StoredItem, currency: Currency): number {
  if (item.price === null) return 0;
  return parseMajor(item.price.toFixed(2), currency).minor * item.quantity;
}

function currencyOf(chosen: ChosenDesign[]): Currency {
  const currencies = new Set(
    chosen.flatMap(({ design }) => [design.currency, ...design.items.map((i) => i.currency)]).filter((c) => c !== null),
  );
  if (currencies.size > 1) {
    throw new Error("The rooms are priced in different currencies.");
  }
  return [...currencies][0] ?? "EUR";
}

export function projectBreakdown(chosen: ChosenDesign[]): Breakdown {
  const currency = currencyOf(chosen);
  const rooms = chosen.map(({ room, design }) => {
    const byCategory = new Map<string, number>();
    for (const item of design.items) {
      const category = item.category ?? "other";
      byCategory.set(category, (byCategory.get(category) ?? 0) + lineMinor(item, currency));
    }
    const lines = [...byCategory].map(([category, totalMinor]) => ({ category, totalMinor }));
    return { room, totalMinor: lines.reduce((sum, l) => sum + l.totalMinor, 0), byCategory: lines };
  });
  return { currency, totalMinor: rooms.reduce((sum, r) => sum + r.totalMinor, 0), rooms };
}

/** A field as a spreadsheet reads it: quoted, and never taken for a formula. */
function field(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function price(minor: number, locale: Locale): string {
  const text = (minor / 100).toFixed(2);
  return locale === "de" ? text.replace(".", ",") : text;
}

/** The home's shopping list as CSV: UTF-8 with a BOM, one row per product. */
export function homeListCsv(chosen: ChosenDesign[], locale: Locale): string {
  const currency = currencyOf(chosen);
  const rows = [["room", "product", "retailer", "price", "quantity", "link"].join(",")];
  for (const { room, design } of chosen) {
    for (const item of design.items) {
      const unit = item.price === null ? "" : price(parseMajor(item.price.toFixed(2), currency).minor, locale);
      rows.push(
        [room, item.name, item.retailer ?? "", unit, String(item.quantity), item.illustrative ? "" : (item.url ?? "")]
          .map(field)
          .join(","),
      );
    }
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
