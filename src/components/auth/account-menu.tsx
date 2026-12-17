"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import type { AccountSummary } from "@/auth/display";
import { safeReturnPath } from "@/auth/return-path";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

type Labels = Dictionary["auth"]["menu"];

function isSummary(value: unknown): value is AccountSummary {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const summary = value as Record<string, unknown>;
  if (summary.signedIn === false) {
    return true;
  }
  return (
    summary.signedIn === true &&
    typeof summary.initial === "string" &&
    (summary.name === null || typeof summary.name === "string") &&
    (summary.admin === undefined || summary.admin === true)
  );
}

/**
 * The account control of the pill navigation. Server markup, and so the page
 * without JavaScript, is the signed-out state: a "Sign in" link. The pages
 * are prerendered and the session cookie is hidden from script, so once in
 * the browser the control asks /auth/session who is there; for a signed-in
 * user it becomes a round button with their initial that opens a menu
 * (Account, My designs, Sign out; and Admin, for an administrator only).
 *
 * The menu follows the menu-button pattern: the button says whether it is
 * open, opening moves focus to the first item, the arrow keys, Home and End
 * move through the items, Escape closes and returns focus, and Tab or a
 * press elsewhere closes.
 */
export function AccountMenu({ locale, labels }: { locale: Locale; labels: Labels }) {
  const pathname = usePathname();
  const [summary, setSummary] = useState<AccountSummary>({ signedIn: false });
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/auth/session", { credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (isSummary(body)) {
          setSummary(body);
        }
      })
      .catch(() => {
        // Offline or aborted: the signed-out control stays.
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  if (!summary.signedIn) {
    const here = safeReturnPath(pathname);
    // The default means "nowhere in particular": leave the address clean.
    const href =
      here === pathname ? `/${locale}/sign-in?returnTo=${encodeURIComponent(here)}` : `/${locale}/sign-in`;
    return (
      <nav ref={root} aria-label={labels.label} className="account">
        <Link href={href} className="account-link">
          {labels.signIn}
        </Link>
      </nav>
    );
  }

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) {
      button.current?.focus();
    }
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      event.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    };
    switch (event.key) {
      case "ArrowDown":
        move(index + 1);
        break;
      case "ArrowUp":
        move(index - 1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(items.length - 1);
        break;
      case "Escape":
        event.preventDefault();
        close(true);
        break;
      case "Tab":
        close(false);
        break;
    }
  }

  const who = summary.name ?? labels.account;

  return (
    <nav ref={root} aria-label={labels.label} className="account">
      <button
        ref={button}
        type="button"
        className="account-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${labels.open}: ${who}`}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span aria-hidden="true">{summary.initial}</span>
      </button>
      {open ? (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={labels.label}
          className="account-menu"
          onKeyDown={onMenuKeyDown}
        >
          {summary.name ? (
            <p role="presentation" className="account-menu-name">
              {summary.name}
            </p>
          ) : null}
          <Link
            role="menuitem"
            href={`/${locale}/account`}
            className="account-menu-item"
            onClick={() => setOpen(false)}
          >
            {labels.account}
          </Link>
          <Link
            role="menuitem"
            href={`/${locale}/account/designs`}
            className="account-menu-item"
            onClick={() => setOpen(false)}
          >
            {labels.designs}
          </Link>
          {/* Only an administrator's answer from /auth/session carries this.
              The admin panel is in English only, whatever the page's language. */}
          {summary.admin === true ? (
            <Link
              role="menuitem"
              href="/en/admin"
              className="account-menu-item"
              onClick={() => setOpen(false)}
            >
              {labels.admin}
            </Link>
          ) : null}
          <form method="post" action="/auth/sign-out">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" role="menuitem" className="account-menu-item">
              {labels.signOut}
            </button>
          </form>
        </div>
      ) : null}
    </nav>
  );
}
