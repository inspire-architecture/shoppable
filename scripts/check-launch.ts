import { pathToFileURL } from "node:url";
import { type SiteConfig, resolveSiteUrl, siteConfig } from "../src/config/site";

// Company details that must be filled in before the site goes live.
const requiredCompanyFields = [
  "legalNameLatin",
  "address",
  "registrationNumber",
  "vatNumber",
  "contactEmail",
] as const;

/**
 * The configuration a production build gets. The check runs outside a build,
 * so the site URL is resolved here the way `next build` resolves it: from
 * NEXT_PUBLIC_SITE_URL, or else the production default.
 */
export function launchConfig(
  rawSiteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL,
): SiteConfig {
  return { ...siteConfig, url: resolveSiteUrl(rawSiteUrl, "production") };
}

/**
 * Names of the config fields that still block a launch: `siteUrl` while the
 * site URL points at localhost, company details that are unknown, and
 * `legalReviewed` while the legal pages are unreviewed.
 */
export function missingLaunchFields(config: SiteConfig): string[] {
  const missing: string[] = [];
  if (new URL(config.url).hostname === "localhost") {
    missing.push("siteUrl");
  }
  for (const field of requiredCompanyFields) {
    const value = config.company[field];
    if (value === null || value.trim() === "") {
      missing.push(field);
    }
  }
  if (!config.legalReviewed) {
    missing.push("legalReviewed");
  }
  return missing;
}

function hint(field: string): string {
  if (field === "siteUrl") {
    return "NEXT_PUBLIC_SITE_URL points at localhost; unset it or set the public address of the site";
  }
  if (field === "legalReviewed") {
    return "set to true once a lawyer has reviewed the legal pages";
  }
  return `company.${field} is not set`;
}

function main(): void {
  const missing = missingLaunchFields(launchConfig());
  if (missing.length === 0) {
    console.log(
      "Launch check passed: the site URL and company details are set and legal copy is reviewed.",
    );
    return;
  }
  console.error(
    `Launch check failed: ${missing.length} field(s) in src/config/site.ts are not ready.`,
  );
  for (const field of missing) {
    console.error(`  - ${field} (${hint(field)})`);
  }
  process.exitCode = 1;
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main();
}
