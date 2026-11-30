import type { InputHTMLAttributes, ReactNode } from "react";
import { AlertIcon } from "@/components/ui/icons";

type Props = {
  /** Also the id of the input, so one form must not use a name twice. */
  name: string;
  label: string;
  /** Shown under the input while there is no error. */
  hint?: string;
  /** The problem with this field. It replaces the hint and is announced with the input. */
  error?: string;
  /** Shown opposite the label, for example a "Forgot your password?" link. */
  aside?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "name" | "id" | "className">;

/**
 * A labelled input with its hint or its error. The input points at whichever
 * is shown with aria-describedby, and says that it is invalid, so a screen
 * reader hears the problem when focus lands on the field.
 */
export function Field({ name, label, hint, error, aside, ...input }: Props) {
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="field">
      <label htmlFor={name} className="field-label">
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="field-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      {error ? (
        <p id={errorId} className="field-error">
          <AlertIcon width={16} height={16} />
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
      {/* After the input in the document, so that Tab goes from one field to
          the next; the stylesheet sets it opposite the label. */}
      {aside ? <div className="field-aside">{aside}</div> : null}
    </div>
  );
}
