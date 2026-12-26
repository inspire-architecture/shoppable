// The market a visitor picked by hand in a tool's brief, kept in the browser
// so that the next visit starts there. No server code and no React in here:
// the workspace, the cookie policy's table and the tests share the one key.

import type { Market } from "@/designs/types";

/**
 * The key in the browser's local storage that holds the chosen market. It is
 * listed in the cookie policy and the privacy policy; rename it there too.
 */
export const MARKET_CHOICE_KEY = "rl-market";

function isMarket(value: string | null): value is Market {
  return value === "GB" || value === "DE";
}

/** The market the visitor chose last time, or null if none was chosen or storage cannot be read. */
export function readMarketChoice(): Market | null {
  try {
    const stored = window.localStorage.getItem(MARKET_CHOICE_KEY);
    return isMarket(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Remembers the visitor's own choice. Where storage cannot be written, nothing happens. */
export function rememberMarketChoice(market: Market): void {
  try {
    window.localStorage.setItem(MARKET_CHOICE_KEY, market);
  } catch {
    // Not remembered: the next visit starts from the visitor's country again.
  }
}
