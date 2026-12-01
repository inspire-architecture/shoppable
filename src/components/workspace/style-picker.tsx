"use client";

import { useEffect, useId, useRef } from "react";
import type { Locale } from "@/i18n/locales";
import { getLocalizedStyle, localizedStyles } from "@/tools/styles";
import type { WorkspaceLabels } from "./types";

/**
 * The style: "No preference" or one of the styles, each with its name and its
 * description. Every description is cut to one line except the chosen one,
 * which is shown in full.
 */
export function StylePicker({
  value,
  locale,
  onChange,
  labels,
}: {
  /** A style slug, or null for no preference. */
  value: string | null;
  /** The language the names and descriptions are shown in. */
  locale: Locale;
  onChange: (style: string | null) => void;
  labels: WorkspaceLabels["brief"];
}) {
  const id = useId();
  const chosen = value === null ? undefined : getLocalizedStyle(value, locale);
  const options = [
    { slug: "", name: labels.styleNone, description: labels.styleNoneDescription },
    ...localizedStyles(locale),
  ];
  const chosenSlug = chosen?.slug ?? "";

  // The list scrolls in its own box. Keep the chosen style in view there,
  // without moving the page.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = list.current;
    const option = box?.querySelector<HTMLElement>('[data-checked="true"]');
    if (!box || !option) {
      return;
    }
    // The list is the option's offset parent (it is positioned in the stylesheet).
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < box.scrollTop) {
      box.scrollTop = top;
    } else if (bottom > box.scrollTop + box.clientHeight) {
      box.scrollTop = bottom - box.clientHeight;
    }
  }, [chosenSlug]);

  return (
    <div className="ws-style">
      <div className="ws-field-head">
        <span id={`${id}-label`} className="ws-field-label">
          {labels.style}
        </span>
        <span data-testid="style-chosen" className="ws-field-value">
          {chosen?.name ?? labels.styleNone}
        </span>
      </div>
      <div ref={list} role="radiogroup" aria-labelledby={`${id}-label`} className="ws-style-list">
        {options.map((option) => {
          const checked = option.slug === chosenSlug;
          const key = option.slug === "" ? "none" : option.slug;
          return (
            <label key={key} className="ws-style-option" data-checked={checked}>
              <input
                type="radio"
                className="sr-only"
                name={`${id}-style`}
                value={option.slug}
                checked={checked}
                aria-labelledby={`${id}-${key}-name`}
                aria-describedby={`${id}-${key}-text`}
                onChange={() => onChange(option.slug === "" ? null : option.slug)}
              />
              <span aria-hidden="true" className="ws-style-mark" />
              <span className="min-w-0">
                <span id={`${id}-${key}-name`} className="ws-style-name">
                  {option.name}
                </span>
                <span id={`${id}-${key}-text`} className="ws-style-text" data-full={checked}>
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
