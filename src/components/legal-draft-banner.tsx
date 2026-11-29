import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

/** Shown on every legal page until a lawyer has reviewed the legal copy. */
export function LegalDraftBanner({
  locale,
  reviewed = siteConfig.legalReviewed,
}: {
  locale: Locale;
  reviewed?: boolean;
}) {
  if (reviewed) {
    return null;
  }
  const { legal } = getDictionary(locale);

  return (
    <div
      role="note"
      className="rounded-xs border border-line border-l-[3px] border-l-accent bg-surface px-5 py-4"
    >
      <p className="font-semibold">{legal.draftTitle}</p>
      <p className="t-small mt-1 text-muted">{legal.draftBody}</p>
    </div>
  );
}
