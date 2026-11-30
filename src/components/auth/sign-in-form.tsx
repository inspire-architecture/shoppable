"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { signInAction } from "@/auth/actions";
import { idleState } from "@/auth/form-state";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { Field } from "./field";
import { Notice } from "./notice";
import { SubmitButton } from "./submit-button";
import { useFocusOnResult } from "./use-focus-on-result";

export type SignInLabels = Pick<Dictionary["auth"], "email" | "password" | "pending"> & {
  submit: string;
  forgot: string;
};

export function SignInForm({
  locale,
  returnTo,
  labels,
  disabled,
}: {
  locale: Locale;
  returnTo: string;
  labels: SignInLabels;
  disabled: boolean;
}) {
  const [state, action] = useActionState(signInAction, idleState);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnResult(state, form);

  return (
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
          autoComplete="current-password"
          required
          error={state.fields.password}
          aside={
            <Link href={`/${locale}/forgot-password`} className="link t-small">
              {labels.forgot}
            </Link>
          }
        />
      </fieldset>
      <SubmitButton pendingLabel={labels.pending} disabled={disabled}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}
