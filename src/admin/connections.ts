// What the admin panel's money comes from, and whether it is connected yet.
// While a source is not connected its tables exist and are empty, and the
// panel says so instead of leaving a zero to be read as "nothing was sold".
// Set a value to true in the change that connects the source.

export const connections = {
  /** A payment provider's checkout and webhook write `subscriptions` and `payments`. */
  payments: false,
  /** An affiliate network's reports write `affiliate_orders`. */
  affiliateNetwork: false,
} as const;
