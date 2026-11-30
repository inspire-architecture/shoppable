"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { forgotPasswordAction } from "@/auth/actions";
import { idleState } from "@/auth/form-state";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { Confirmation } from "./confirmation";
import { Field } from "./field";
import { Notice } from "./notice";
import { SubmitButton } from "./submit-button";
import { useFocusOnResult } from "./use-focus-on-result";

export type ForgotLabels = Pick<Dictionary["auth"], "email" | "pending"> &
  Pick<Dictionary["auth"]["forgot"], "submit" | "sentTitle" | "sentBody" | "sentHelp" | "back">;

export function ForgotPasswordForm({
  locale,
  labels,
  disabled,
}: {
  locale: Locale;
  labels: ForgotLabels;
  disabled: boolean;
}) {
  const [state, action] = useActionState(forgotPasswordAction, idleState);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnResult(state, form);

  if (state.status === "done") {
    return (
      <Confirmation title={labels.sentTitle}>
        <p>{labels.sentBody}</p>
        <p className="t-small">{labels.sentHelp}</p>
        <p className="t-small pt-1">
          <Link href={`/${locale}/sign-in`} className="link">
            {labels.back}
          </Link>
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
          name="email"
          label={labels.email}
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={state.values.email ?? ""}
          error={state.fields.email}
        />
      </fieldset>
      <SubmitButton pendingLabel={labels.pending} disabled={disabled}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}
