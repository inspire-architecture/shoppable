import { locale as rootLocale } from "next/root-params";
import { NotFoundContent } from "@/components/not-found-content";
import { siteConfig } from "@/config/site";
import { isLocale } from "@/i18n/locales";

/**
 * The 404 page inside a locale: for an address under /en or /de that matches
 * no page, and wherever a page calls notFound(). It renders inside the locale
 * layout, so the header, the footer and <html lang> are the page's language.
 */
export default async function LocaleNotFound() {
  const value = await rootLocale();
  return <NotFoundContent locale={isLocale(value) ? value : siteConfig.defaultLocale} />;
}
