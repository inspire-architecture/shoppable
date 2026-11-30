"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Paths that are never counted. The server refuses them too (src/usage/track.ts). */
function isUntracked(path: string): boolean {
  return /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:admin|api|auth|go)(?:\/|$)/i.test(path);
}

/** Whether the browser asks not to be tracked: Do Not Track or Global Privacy Control. */
function asksNotToBeTracked(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const win = window as Window & { doNotTrack?: string };
  const dnt = nav.doNotTrack ?? win.doNotTrack ?? nav.msDoNotTrack;
  return nav.globalPrivacyControl === true || dnt === "1" || dnt === "yes";
}

/**
 * Tells the site's own page-view count about each page the visitor opens: one
 * POST to /api/track with the path and, for the first page only, where the
 * visitor came from. It sets no cookie and stores nothing in the browser.
 * Nothing is sent when the browser asks not to be tracked, and nothing for
 * the admin panel. It renders nothing.
 */
export function TrackPageView() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (pathname === null || pathname === last.current) {
      return;
    }
    const first = last.current === null;
    last.current = pathname;
    if (isUntracked(pathname) || asksNotToBeTracked()) {
      return;
    }
    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Only the first page has an outside referrer; later ones came from here.
      body: JSON.stringify({ path: pathname, referrer: first ? document.referrer : "" }),
      credentials: "same-origin",
      cache: "no-store",
      keepalive: true,
    }).catch(() => {
      // A view that is not counted is nobody's problem.
    });
  }, [pathname]);

  return null;
}
