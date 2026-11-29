"use client";

import { useId } from "react";
import { fill, type WorkspaceLabels } from "./types";

/** The limit of the agent endpoint (`MAX_REQUIREMENTS_LENGTH` in src/agent/request.ts). */
export const MAX_REQUIREMENTS_LENGTH = 1000;

/**
 * The requirements: free text about must-haves, things to keep and household
 * needs. At most 1000 characters, with a counter.
 */
export function RequirementsBox({
  value,
  onChange,
  labels,
}: {
  value: string;
  onChange: (requirements: string) => void;
  labels: WorkspaceLabels["brief"];
}) {
  const id = useId();
  const count = value.length;
  const numbers = { count, max: MAX_REQUIREMENTS_LENGTH };

  return (
    <div className="ws-requirements">
      <div className="ws-field-head">
        <label htmlFor={`${id}-box`} className="ws-field-label">
          {labels.requirements}
        </label>
        <span
          data-testid="requirements-counter"
          data-full={count >= MAX_REQUIREMENTS_LENGTH}
          aria-hidden="true"
          className="ws-counter t-figure"
        >
          {fill(labels.counter, numbers)}
        </span>
      </div>
      <textarea
        id={`${id}-box`}
        className="ws-input ws-textarea"
        rows={3}
        maxLength={MAX_REQUIREMENTS_LENGTH}
        placeholder={labels.requirementsPlaceholder}
        aria-describedby={`${id}-hint ${id}-count`}
        value={value}
        onChange={(event) => onChange(event.target.value.slice(0, MAX_REQUIREMENTS_LENGTH))}
      />
      <p id={`${id}-hint`} className="ws-field-hint">
        {labels.requirementsHint}
      </p>
      <p id={`${id}-count`} className="sr-only">
        {fill(labels.counterLabel, numbers)}
      </p>
    </div>
  );
}
