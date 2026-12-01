"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useId, useState } from "react";
import { CloseIcon, MenuIcon } from "./ui/icons";

// Without JavaScript the menu button cannot open the panel, so on narrow
// screens the links are shown inside the bar instead, which then stops being
// a pill and no longer sticks.
const NO_SCRIPT_CSS = `
@media (max-width: 63.99rem) {
  .site-header { position: static; }
  .nav-pill { flex-wrap: wrap; border-radius: 1rem; padding: 0.5rem 0.75rem; }
  .nav-toggle { display: none; }
  .nav-panel, .nav-panel[data-open="false"] {
    display: block; position: static; width: 100%; padding: 0; border: 0;
    background: none; box-shadow: none;
  }
  .nav-list { display: flex; flex-wrap: wrap; }
}
`;

export type NavItem = { href: string; label: string };

/**
 * The links of the pill navigation. From 1024px they sit in the pill; below
 * that they are in a panel under the bar, opened with the menu button, with
 * `panelEnd` after them.
 */
export function SiteNav({
  label,
  items,
  labels,
  panelEnd,
}: {
  label: string;
  items: readonly NavItem[];
  labels: { openMenu: string; closeMenu: string };
  /** Shown at the end of the panel on narrow screens only, such as the language switch. */
  panelEnd?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <nav aria-label={label} className="ml-auto lg:mx-auto">
      <noscript>
        <style>{NO_SCRIPT_CSS}</style>
      </noscript>
      <button
        type="button"
        className="nav-toggle icon-btn"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? labels.closeMenu : labels.openMenu}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <CloseIcon /> : <MenuIcon />}
      </button>
      <div id={panelId} className="nav-panel" data-open={open}>
        <ul className="nav-list">
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="nav-link" onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        {panelEnd ? <div className="nav-panel-end">{panelEnd}</div> : null}
      </div>
    </nav>
  );
}
