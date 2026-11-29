import { siteConfig } from "@/config/site";

/** Shown in place of a company detail that is not known yet. */
export const PENDING = "To be added before launch";

export function orPending(value: string | null): string {
  return value !== null && value.trim() !== "" ? value : PENDING;
}

export const brand = siteConfig.name;
export const company = siteConfig.company;
