import { AlertIcon } from "@/components/ui/icons";
import { PillButton } from "@/components/ui/pill-button";
import { SectionLabel } from "@/components/ui/section-label";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

/**
 * What an account page shows while accounts are not configured on this copy
 * of the site: a calm notice with a way on, not an error.
 */
export function AccountNotConfigured({ locale }: { locale: Locale }) {
  const { account: t } = getDictionary(locale);

  return (
    <div className="container-page pt-12 pb-20 lg:pt-20 lg:pb-32">
      <SectionLabel>{t.label}</SectionLabel>
      <div role="note" className="card mt-6 max-w-[46rem] p-6 sm:p-10">
        <span className="flex size-11 items-center justify-center rounded-full border border-line-strong bg-raised">
          <AlertIcon />
        </span>
        <h1 className="t-h2 mt-6">{t.notConfigured.title}</h1>
        <p className="t-lead mt-5 max-w-prose-text">{t.notConfigured.body}</p>
        <p className="mt-8">
          <PillButton href={`/${locale}/explore`} variant="ghost" arrow>
            {t.notConfigured.explore}
          </PillButton>
        </p>
      </div>
    </div>
  );
}
