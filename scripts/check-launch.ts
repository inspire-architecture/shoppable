import { pathToFileURL } from "node:url";
import { type SiteConfig, siteConfig } from "../src/config/site";

// Company details that must be filled in before the site goes live.
const requiredCompanyFields = [
  "legalNameLatin",
  "address",
  "registrationNumber",
  "vatNumber",
  "contactEmail",
] as const;

/**
 * Names of the config fields that still block a launch: company details that
 * are unknown, and `legalReviewed` while the legal pages are unreviewed.
 */
export function missingLaunchFields(config: SiteConfig): string[] {
  const missing: string[] = requiredCompanyFields.filter((field) => {
    const value = config.company[field];
    return value === null || value.trim() === "";
  });
  if (!config.legalReviewed) {
    missing.push("legalReviewed");
  }
  return missing;
}

function main(): void {
  const missing = missingLaunchFields(siteConfig);
  if (missing.length === 0) {
    console.log("Launch check passed: company details are set and legal copy is reviewed.");
    return;
  }
  console.error(
    `Launch check failed: ${missing.length} field(s) in src/config/site.ts are not ready.`,
  );
  for (const field of missing) {
    console.error(
      field === "legalReviewed"
        ? `  - ${field} (set to true once a lawyer has reviewed the legal pages)`
        : `  - ${field} (company.${field} is not set)`,
    );
  }
  process.exitCode = 1;
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main();
}
