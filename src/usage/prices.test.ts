// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DEFAULT_AGENT_MODEL } from "@/agent/config";
import { RENDER_ENDPOINT } from "@/agent/render";
import { MODEL_PRICES, modelCostUsd, RENDER_PRICE, renderCostUsd } from "./prices";

describe("the price table", () => {
  it("has a price for the default model, with where it came from and when", () => {
    const price = MODEL_PRICES[DEFAULT_AGENT_MODEL];

    expect(price).toBeDefined();
    expect(price).not.toBeNull();
    expect(price?.inputPerMTok).toBeGreaterThan(0);
    expect(price?.outputPerMTok).toBeGreaterThan(0);
    expect(price?.source).not.toBe("");
    expect(price?.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("prices a render of the endpoint the site uses, with its source and date", () => {
    expect(RENDER_PRICE.endpoint).toBe(RENDER_ENDPOINT);
    expect(RENDER_PRICE.usdPerRender).toBe(0.03);
    expect(RENDER_PRICE.source).not.toBe("");
    expect(RENDER_PRICE.asOf).toBe("2026-11-29");
    expect(renderCostUsd()).toBe(0.03);
  });
});

describe("modelCostUsd", () => {
  it("is tokens times the price per million, input and output apart", () => {
    const price = MODEL_PRICES[DEFAULT_AGENT_MODEL]!;

    expect(modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens: 1_000_000, outputTokens: 0 })).toBe(
      price.inputPerMTok,
    );
    expect(modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens: 0, outputTokens: 1_000_000 })).toBe(
      price.outputPerMTok,
    );
    expect(modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens: 12_000, outputTokens: 800 })).toBeCloseTo(
      (12_000 * price.inputPerMTok + 800 * price.outputPerMTok) / 1_000_000,
      9,
    );
  });

  it("is rounded to the six decimals the database keeps", () => {
    const cost = modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens: 1, outputTokens: 1 })!;
    expect(Number(cost.toFixed(6))).toBe(cost);
  });

  it("is null, not a guess, for a model that has no price in the table", () => {
    expect(modelCostUsd("some-other-model", { inputTokens: 5000, outputTokens: 100 })).toBeNull();
    expect(modelCostUsd("toString", { inputTokens: 5000, outputTokens: 100 })).toBeNull();
  });

  it("is null for token counts that are not whole numbers of zero or more", () => {
    expect(modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens: -1, outputTokens: 0 })).toBeNull();
    expect(modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens: Number.NaN, outputTokens: 0 })).toBeNull();
  });
});
