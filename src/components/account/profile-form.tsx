"use client";

import { useActionState, useRef } from "react";
import { idleState } from "@/auth/form-state";
import { Field } from "@/components/auth/field";
import { Notice } from "@/components/auth/notice";
import { SubmitButton } from "@/components/auth/submit-button";
import { useFocusOnResult } from "@/components/auth/use-focus-on-result";
import { AlertIcon, CheckIcon } from "@/components/ui/icons";
import { updateProfileAction } from "@/designs/actions";
import { DISPLAY_NAME_MAX, type Market, MARKETS } from "@/designs/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

export type ProfileLabels = Pick<
  Dictionary["account"]["settings"],
  "name" | "nameHint" | "market" | "marketHint" | "markets" | "save" | "pending"
>;

/** The name and the market of the profile. */
export function ProfileForm({
  locale,
  displayName,
  market,
  labels,
}: {
  locale: Locale;
  displayName: string;
  market: Market;
  labels: ProfileLabels;
}) {
  const [state, action] = useActionState(updateProfileAction, idleState);
  const form = useRef<HTMLFormElement>(null);
  useFocusOnResult(state, form);
  const chosen = state.values.market === "GB" || state.values.market === "DE" ? state.values.market : market;

  return (
    <form ref={form} action={action} noValidate className="grid gap-6">
      <input type="hidden" name="locale" value={locale} />
      {state.status === "error" && state.message ? <Notice role="alert">{state.message}</Notice> : null}
      <Field
        name="displayName"
        label={labels.name}
        type="text"
        autoComplete="name"
        maxLength={DISPLAY_NAME_MAX}
        defaultValue={state.values.displayName ?? displayName}
        hint={labels.nameHint}
        error={state.fields.displayName}
      />
      <fieldset className="field" aria-describedby="market-hint">
        <legend className="field-label mb-2">{labels.market}</legend>
        {/* The key resets the choice to what the server last saw. */}
        <div className="segments" key={chosen}>
          {MARKETS.map((option) => (
            <label key={option} className="segment">
              <input
                type="radio"
                name="market"
                value={option}
                defaultChecked={option === chosen}
                className="sr-only"
              />
              {labels.markets[option]}
            </label>
          ))}
        </div>
        {state.fields.market ? (
          <p id="market-hint" className="field-error">
            <AlertIcon width={16} height={16} />
            {state.fields.market}
          </p>
        ) : (
          <p id="market-hint" className="field-hint">
            {labels.marketHint}
          </p>
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <SubmitButton pendingLabel={labels.pending} className="">
          {labels.save}
        </SubmitButton>
        <p role="status" className="t-small flex items-center gap-2 text-muted">
          {state.status === "done" && state.message ? (
            <>
              <CheckIcon width={18} height={18} className="text-ink" />
              {state.message}
            </>
          ) : null}
        </p>
      </div>
    </form>
  );
}
