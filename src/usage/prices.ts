import "server-only";
import { DEFAULT_AGENT_MODEL } from "@/agent/config";
import { RENDER_ENDPOINT } from "@/agent/render";

// What a model turn and a render cost, in US dollars. Costs in the admin panel
// are computed from this table and the token counts the model API returns;
// nothing is estimated. A price is only ever written here together with where
// it was read and on which day. When a price changes, change it here: rows
// already recorded keep the cost they were recorded with.

export type TokenPrice = {
  /** US dollars per million input tokens. */
  inputPerMTok: number;
  /** US dollars per million output tokens. */
  outputPerMTok: number;
  source: string;
  /** The day the price was read, YYYY-MM-DD. */
  asOf: string;
};

/**
 * Prices by model id. A model that is missing, or whose entry is null, has no
 * known price: its turns are recorded with their tokens and a null cost, and
 * the admin panel says "price not set". Never fill a gap with a guess.
 */
export const MODEL_PRICES: Record<string, TokenPrice | null> = {
  [DEFAULT_AGENT_MODEL]: {
    inputPerMTok: 2,
    outputPerMTok: 10,
    source:
      "Claude API reference, model table (first-party API rates; the cached table is dated 2026-11-03)",
    asOf: "2026-11-30",
  },
};

/** The price of one picture from the image service. */
export const RENDER_PRICE = {
  endpoint: RENDER_ENDPOINT,
  usdPerRender: 0.03,
  source: "fal catalogue price per image, as measured in the stage 0 pilot (docs/stage0-pilot/README.md)",
  asOf: "2026-11-29",
} as const;

function isCount(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

/**
 * The cost of one model turn in US dollars, to the six decimals the database
 * keeps, or null when the model has no price. The loop counts tokens written
 * to and read from the prompt cache as input tokens; the site does not use
 * the cache, and if it ever does this prices them at the full input rate,
 * which errs on the high side.
 */
export function modelCostUsd(
  model: string,
  tokens: { inputTokens: number; outputTokens: number },
): number | null {
  const price = Object.hasOwn(MODEL_PRICES, model) ? MODEL_PRICES[model] : null;
  if (price === null || !isCount(tokens.inputTokens) || !isCount(tokens.outputTokens)) {
    return null;
  }
  const dollars =
    (tokens.inputTokens * price.inputPerMTok + tokens.outputTokens * price.outputPerMTok) / 1_000_000;
  return Math.round(dollars * 1_000_000) / 1_000_000;
}

export function renderCostUsd(): number {
  return RENDER_PRICE.usdPerRender;
}
