import { siteConfig } from "@/config/site";
import type { Locale } from "./locales";

/**
 * The locale for a visitor who opens the bare address of the site, from the
 * browser's Accept-Language header. The languages are taken in the order of
 * their weight (q); the first that is German or English decides. Anything
 * else, a missing header or one that cannot be read means English.
 *
 * No cookie is read or set: the same header always gives the same answer.
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  const ranges = (acceptLanguage ?? "")
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params
        .map((param) => param.trim().match(/^q=([0-9.]+)$/i))
        .find((match) => match !== null);
      const weight = q ? Number(q[1]) : 1;
      return { tag: tag.trim().toLowerCase(), weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((range) => range.tag !== "" && range.weight > 0)
    // Heaviest first; at the same weight, the order the browser wrote them in.
    .sort((a, b) => b.weight - a.weight || a.index - b.index);

  for (const { tag } of ranges) {
    const language = tag.split("-")[0];
    if (language === "de") {
      return "de";
    }
    if (language === "en") {
      return "en";
    }
  }
  return siteConfig.defaultLocale;
}
