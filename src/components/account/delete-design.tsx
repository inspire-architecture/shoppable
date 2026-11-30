import { SubmitButton } from "@/components/auth/submit-button";
import { deleteDesignAction } from "@/designs/actions";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

/**
 * Deletes one design. The first press only opens the question; the button
 * inside sends the form. The form carries the design's id and nothing about
 * the user, who is read from the session on the server.
 */
export function DeleteDesign({ locale, id }: { locale: Locale; id: string }) {
  const { account: t, auth } = getDictionary(locale);

  return (
    <details className="confirm">
      <summary className="pill pill-ghost pill-quiet pill-sm">{t.design.delete}</summary>
      <form action={deleteDesignAction} className="notice notice-plain mt-4 max-w-[34rem] flex-col gap-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={id} />
        <p>{t.design.deleteQuestion}</p>
        <SubmitButton variant="ghost" size="sm" pendingLabel={auth.pending} className="self-start">
          {t.design.deleteConfirm}
        </SubmitButton>
      </form>
    </details>
  );
}
