import { pathToFileURL } from "node:url";
import { CONSENT_VERSION } from "../src/billing/consent";
import { type SiteConfig, resolveSiteUrl, siteConfig } from "../src/config/site";
import { LEGAL_UPDATED } from "../src/content/legal/en/shared";

// Company details that must be filled in before the site goes live.
const requiredCompanyFields = [
  "legalNameLatin",
  "address",
  "addressLocal",
  "registrationNumber",
  "vatNumber",
  "contactEmail",
  "managingDirector",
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
 * `legalStatus` while the legal pages are still a draft. Legal pages the owner
 * has approved do not block a launch; a lawyer's review is not required.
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
  if (config.legalStatus === "draft") {
    missing.push("legalStatus");
  }
  return missing;
}

type Env = Record<string, string | undefined>;

const set = (value: string | undefined) => Boolean(value?.trim());

/**
 * What still stands in the way of taking payments, while PAYMENTS_ENABLED is
 * "1". With any of the Stripe or service-role problems the switch quietly
 * stays off; without email, customers get no receipts of their package.
 * `legalUpdated` is the date on the legal pages: the payments texts were
 * written on CONSENT_VERSION, so an older date means they were never approved.
 */
export function paymentsLaunchWarnings(env: Env, legalUpdated: string = LEGAL_UPDATED): string[] {
  if (env.PAYMENTS_ENABLED?.trim() !== "1") {
    return [];
  }
  const warnings: string[] = [];
  const key = env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (/^(sk|rk)_live_\S+$/.test(key)) {
    if (env.PAYMENTS_ALLOW_LIVE?.trim() !== "1") {
      warnings.push("STRIPE_SECRET_KEY is a live key but PAYMENTS_ALLOW_LIVE is not 1, so payments stay off");
    }
  } else if (!/^(sk|rk)_test_\S+$/.test(key)) {
    warnings.push("STRIPE_SECRET_KEY is missing or is not a secret or restricted key (sk_ / rk_), so payments stay off");
  }
  if (!/^whsec_\S+$/.test(env.STRIPE_WEBHOOK_SECRET?.trim() ?? "")) {
    warnings.push("STRIPE_WEBHOOK_SECRET is missing or does not start with whsec_, so payments stay off");
  }
  if (!set(env.SUPABASE_SERVICE_ROLE_KEY)) {
    warnings.push("SUPABASE_SERVICE_ROLE_KEY is not set, so payments stay off");
  }
  if (!set(env.RESEND_API_KEY)) {
    warnings.push("RESEND_API_KEY is not set, so no order emails are sent");
  }
  if (!set(env.EMAIL_FROM)) {
    warnings.push("EMAIL_FROM is not set, so no order emails are sent");
  }
  if (legalUpdated < CONSENT_VERSION) {
    warnings.push(
      `LEGAL_UPDATED (${legalUpdated}) is older than the payments texts (${CONSENT_VERSION}); have them approved and update the date`,
    );
  }
  return warnings;
}

function hint(field: string): string {
  if (field === "siteUrl") {
    return "NEXT_PUBLIC_SITE_URL points at localhost; unset it or set the public address of the site";
  }
  if (field === "legalStatus") {
    return 'the legal pages are a draft; set to "owner-approved" or "lawyer-reviewed" once they are approved';
  }
  return `company.${field} is not set`;
}

function main(): void {
  const warnings = paymentsLaunchWarnings(process.env);
  if (warnings.length > 0) {
    console.error(`Payments check failed: ${warnings.length} problem(s) with PAYMENTS_ENABLED=1.`);
    for (const warning of warnings) {
      console.error(`  - ${warning}`);
    }
    process.exitCode = 1;
  }
  const config = launchConfig();
  const missing = missingLaunchFields(config);
  if (missing.length === 0) {
    console.log(
      `Launch check passed: the site URL and the company details are set, and the legal pages are ${config.legalStatus}.`,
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
