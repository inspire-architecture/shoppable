import { siteConfig } from "@/config/site";

export type Locale = "en";

export function isLocale(value: string): value is Locale {
  return (siteConfig.locales as readonly string[]).includes(value);
}
