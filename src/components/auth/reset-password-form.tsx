"use client";

import { useActionState, useRef } from "react";
import { resetPasswordAction } from "@/auth/actions";
import { idleState, MIN_PASSWORD_LENGTH } from "@/auth/form-state";
import { PillButton } from "@/components/ui/pill-button";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { Confirmation } from "./confirmation";
import { Field } from "./field";
import { Notice } from "./notice";
import { SubmitButton } from "./submit-button";
import { useFocusOnResult } from "./use-focus-on-result";

export type ResetLabels = Pick<Dictionary["auth"], "passwordHint" | "pending"> &
  Pick<
    Dictionary["auth"]["reset"],
    "newPassword" | "repeat" | "submit" | "doneTitle" | "doneBody" | "toAccount"
  >;

export function ResetPasswordForm({
  locale,
  labels,
  disabled,
}: {
  locale: Locale;
  labels: ResetLabels;
  disabled: boolean;
}) {
  const [state, action] = useActionState(resetPasswordAction, idleState);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnResult(state, form);

  if (state.status === "done") {
    return (
      <Confirmation title={labels.doneTitle} icon="check">
        <p>{labels.doneBody}</p>
        <p className="pt-2">
          <PillButton href={`/${locale}/account`} arrow>
            {labels.toAccount}
          </PillButton>
        </p>
      </Confirmation>
    );
  }

  return (
    <form ref={form} action={action} noValidate className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      {state.message ? <Notice role="alert">{state.message}</Notice> : null}
      <fieldset className="form-group" disabled={disabled}>
        <Field
          name="password"
          label={labels.newPassword}
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          hint={labels.passwordHint}
          error={state.fields.password}
        />
        <Field
          name="repeat"
          label={labels.repeat}
          type="password"
          autoComplete="new-password"
          required
          error={state.fields.repeat}
        />
      </fieldset>
      <SubmitButton pendingLabel={labels.pending} disabled={disabled}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}
