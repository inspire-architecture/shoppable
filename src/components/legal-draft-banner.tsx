import { type LegalStatus, siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

/**
 * Shown on every legal page while the legal copy is a draft. Once the owner
 * has approved it, or a lawyer has reviewed it, nothing is rendered.
 */
export function LegalDraftBanner({
  locale,
  status = siteConfig.legalStatus,
}: {
  locale: Locale;
  status?: LegalStatus;
}) {
  if (status !== "draft") {
    return null;
  }
  const { legal } = getDictionary(locale);

  return (
    <div role="note" className="rounded-panel border border-line-strong bg-surface px-5 py-4">
      <p className="font-semibold">{legal.draftTitle}</p>
      <p className="t-small mt-1 text-muted">{legal.draftBody}</p>
    </div>
  );
}
