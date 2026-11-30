// The state a form's server action returns to the form. This file has no
// server code in it, so the form components may import it.

export type FormState = {
  status: "idle" | "error" | "done";
  /** A message about the whole form. */
  message: string | null;
  /** Messages by field name. */
  fields: Record<string, string>;
  /** Values to put back into the form. Never a password. */
  values: Record<string, string>;
};

export const idleState: FormState = { status: "idle", message: null, fields: {}, values: {} };

/** The shortest password a new account or a reset accepts. */
export const MIN_PASSWORD_LENGTH = 10;
