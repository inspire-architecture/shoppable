"use client";

import { useActionState, useRef } from "react";
import { idleState } from "@/auth/form-state";
import { Field } from "@/components/auth/field";
import { Notice } from "@/components/auth/notice";
import { SubmitButton } from "@/components/auth/submit-button";
import { useFocusOnResult } from "@/components/auth/use-focus-on-result";
import { deleteAccountAction } from "@/designs/actions";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

export type DeleteAccountLabels = Pick<
  Dictionary["account"]["settings"],
  "deleteConfirmLabel" | "deleteSubmit" | "pending"
>;

/**
 * Deletes the account. The user types their email address to confirm; the
 * server compares it with the address of the session and deletes that
 * session's account, whatever else the form might carry.
 */
export function DeleteAccountForm({ locale, labels }: { locale: Locale; labels: DeleteAccountLabels }) {
  const [state, action] = useActionState(deleteAccountAction, idleState);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnResult(state, form);

  return (
    <form ref={form} action={action} noValidate className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      {state.message ? <Notice role="alert">{state.message}</Notice> : null}
      <Field
        name="confirm"
        label={labels.deleteConfirmLabel}
        type="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        required
        error={state.fields.confirm}
      />
      <SubmitButton variant="ghost" pendingLabel={labels.pending} className="justify-self-start">
        {labels.deleteSubmit}
      </SubmitButton>
    </form>
  );
}
