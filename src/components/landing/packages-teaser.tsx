import { SectionHeading } from "@/components/landing/section-heading";
import { PillButton } from "@/components/ui/pill-button";
import { PACKAGE_CODES, PACKAGE_NAMES } from "@/billing/packages";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import type { Locale } from "@/i18n/locales";

/**
 * The paid packages on the home page: what each one gives, and a link to the
 * prices. No price is shown here: prices depend on the market, and the
 * pricing page reads them from the table the admin keeps.
 */
export function PackagesTeaser({ locale }: { locale: Locale }) {
  const copy = getBillingCopy(locale);
  return (
    <section aria-labelledby="packages-title" className="container-page section">
      <SectionHeading
        id="packages-title"
        label={copy.home.label}
        title={copy.home.title}
        intro={copy.home.intro}
        action={
          <PillButton href={`/${locale}/pricing`} variant="ghost" arrow>
            {copy.home.cta}
          </PillButton>
        }
      />
      <ul className="mt-12 grid gap-4 lg:mt-16 lg:grid-cols-3 lg:gap-6">
        {PACKAGE_CODES.map((code) => {
          const pack = copy.pricing.packages[code];
          return (
            <li key={code} className="card grid content-start gap-4 p-6 lg:p-8">
              <h3 className="t-label">{PACKAGE_NAMES[code]}</h3>
              <p>{pack.description}</p>
              <ul className="grid gap-1 text-sm">
                {pack.includes.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
