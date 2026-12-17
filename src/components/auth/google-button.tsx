import { googleSignInAction } from "@/auth/actions";
import type { Locale } from "@/i18n/locales";
import { SubmitButton } from "./submit-button";

/**
 * Starts sign-in with Google. It is a form of its own, sent to the server,
 * which answers with a redirect to the auth service; nothing is loaded from
 * Google by this page. The button is text only: the site shows no third-party
 * logos.
 */
export function GoogleButton({
  locale,
  returnTo,
  label,
  pendingLabel,
  disabled,
}: {
  locale: Locale;
  returnTo: string;
  label: string;
  pendingLabel: string;
  disabled: boolean;
}) {
  return (
    <form action={googleSignInAction}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <SubmitButton variant="ghost" pendingLabel={pendingLabel} disabled={disabled}>
        {label}
      </SubmitButton>
    </form>
  );
}
