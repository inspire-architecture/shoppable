"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/config/site";
import { type Locale, localeNames, pathInLocale } from "@/i18n/locales";

/**
 * EN / DE: the same page in the other language. Each link keeps the path and
 * changes only the locale at its start; the current language is marked and
 * not a link. Server markup already carries the right addresses, so it works
 * without JavaScript.
 */
export function LanguageSwitch({
  locale,
  label,
  className = "",
}: {
  locale: Locale;
  /** The name of the group, in the page's language. */
  label: string;
  className?: string;
}) {
  const pathname = usePathname() ?? `/${locale}`;

  return (
    <nav aria-label={label} className={`lang-switch ${className}`.trim()}>
      <ul>
        {siteConfig.locales.map((target) => (
          <li key={target}>
            {target === locale ? (
              <span className="lang-switch-item" aria-current="true" lang={target}>
                <span aria-hidden="true">{target.toUpperCase()}</span>
                <span className="sr-only">{localeNames[target]}</span>
              </span>
            ) : (
              <Link
                href={pathInLocale(pathname, target)}
                hrefLang={target}
                lang={target}
                className="lang-switch-item"
              >
                <span aria-hidden="true">{target.toUpperCase()}</span>
                <span className="sr-only">{localeNames[target]}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
