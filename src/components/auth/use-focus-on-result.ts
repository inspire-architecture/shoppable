"use client";

import { type RefObject, useEffect } from "react";
import type { FormState } from "@/auth/form-state";

/**
 * After a form comes back with a problem, moves focus to the first field that
 * is wrong, or else to the message about the whole form, so that keyboard and
 * screen-reader users land on what needs attention.
 */
export function useFocusOnResult(state: FormState, form: RefObject<HTMLFormElement | null>): void {
  useEffect(() => {
    if (state.status !== "error") {
      return;
    }
    const target =
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      form.current?.querySelector<HTMLElement>('[role="alert"]');
    target?.focus();
  }, [state, form]);
}
