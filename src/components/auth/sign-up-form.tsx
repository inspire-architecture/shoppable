"use client";

import Link from "next/link";
import { type ReactNode, useActionState, useRef } from "react";
import { signUpAction } from "@/auth/actions";
import { idleState, MIN_PASSWORD_LENGTH } from "@/auth/form-state";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { Confirmation } from "./confirmation";
import { Field } from "./field";
import { Notice } from "./notice";
import { SubmitButton } from "./submit-button";
import { useFocusOnResult } from "./use-focus-on-result";

export type SignUpLabels = Pick<Dictionary["auth"], "email" | "password" | "passwordHint" | "pending"> &
  Pick<Dictionary["auth"]["signUp"], "submit" | "sentTitle" | "sentBody" | "sentHelp" | "signIn"> & {
    forgot: string;
  };

export function SignUpForm({
  locale,
  returnTo,
  labels,
  disabled,
  before,
}: {
  locale: Locale;
  returnTo: string;
  labels: SignUpLabels;
  disabled: boolean;
  /** Shown above the form, and gone with it once it is sent: the Google button. */
  before?: ReactNode;
}) {
  const [state, action] = useActionState(signUpAction, idleState);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnResult(state, form);

  if (state.status === "done") {
    return (
      <Confirmation title={labels.sentTitle}>
        <p>{labels.sentBody}</p>
        <p className="t-small">{labels.sentHelp}</p>
        <p className="t-small flex flex-wrap gap-x-5 gap-y-2 pt-1">
          <Link href={`/${locale}/sign-in?returnTo=${encodeURIComponent(returnTo)}`} className="link">
            {labels.signIn}
          </Link>
          <Link href={`/${locale}/forgot-password`} className="link">
            {labels.forgot}
          </Link>
        </p>
      </Confirmation>
    );
  }

  return (
    <>
      {before}
      <form ref={form} action={action} noValidate className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="returnTo" value={returnTo} />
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
        <Field
          name="password"
          label={labels.password}
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          hint={labels.passwordHint}
          error={state.fields.password}
        />
      </fieldset>
        <SubmitButton pendingLabel={labels.pending} disabled={disabled}>
          {labels.submit}
        </SubmitButton>
      </form>
    </>
  );
}
