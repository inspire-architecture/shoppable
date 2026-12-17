"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import {
  cookieNoticePlacement,
  hasSeenCookieNotice,
  onCookieNoticeChange,
  rememberCookieNotice,
} from "@/lib/cookie-notice";
import { PillButton } from "./ui/pill-button";

type Labels = Dictionary["cookieNotice"];

/**
 * "notice": the site sets only strictly necessary cookies, so the visitor is
 * told once and there is nothing to choose. "consent": for the day a cookie
 * that needs consent is added; it will ask per category before anything is
 * set. Only "notice" is built.
 */
export type CookieNoticeMode = "notice" | "consent";

/** On the server, and until the page has hydrated, the notice is not shown. */
function seenOnServer(): boolean {
  return true;
}

/**
 * Tells a new visitor, once, that the site uses only essential cookies: one
 * sentence, a link to the cookie policy and an "OK" button. It blocks
 * nothing and takes no focus. Dismissing it is remembered in local storage;
 * where storage is unavailable it stays away for the rest of the page view.
 *
 * The wrapper is a polite live region that is in the page from the start, so
 * a screen reader announces the notice when it appears without interrupting.
 * Server markup holds the empty wrapper only: the notice appears after
 * hydration, over the page or after its end, and never moves what is there.
 */
export function CookieNotice({
  labels,
  policyHref,
  mode = "notice",
}: {
  labels: Labels;
  /** The cookie policy of the page's locale. */
  policyHref: string;
  mode?: CookieNoticeMode;
}) {
  const pathname = usePathname();
  const seen = useSyncExternalStore(onCookieNoticeChange, hasSeenCookieNotice, seenOnServer);
  const [dismissed, setDismissed] = useState(false);

  if (mode !== "notice") {
    // Showing the plain notice here would look like consent had been asked.
    throw new Error(`CookieNotice: the "${mode}" mode is not built yet. Only "notice" exists.`);
  }

  const placement = cookieNoticePlacement(pathname);
  if (placement === "none") {
    return null;
  }

  function dismiss() {
    rememberCookieNotice();
    setDismissed(true);
  }

  return (
    <div className="cookie-notice" data-placement={placement} aria-live="polite">
      {seen || dismissed ? null : (
        <section aria-label={labels.label} className="cookie-notice-box">
          <p>
            {labels.text}{" "}
            <Link href={policyHref} className="link whitespace-nowrap">
              {labels.link}
            </Link>
          </p>
          <PillButton variant="ghost" size="sm" onClick={dismiss}>
            {labels.ok}
          </PillButton>
        </section>
      )}
    </div>
  );
}
