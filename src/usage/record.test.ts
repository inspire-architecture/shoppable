// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { DEFAULT_AGENT_MODEL } from "@/agent/config";
import { emptyUsageMemory, memoryUsageSource, type UsageMemory } from "./memory-source";
import { modelCostUsd } from "./prices";
import { usageRecorder } from "./record";

const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const now = () => new Date("2026-11-30T10:00:00.000Z");

let state: UsageMemory;
let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  state = emptyUsageMemory();
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  logged.mockRestore();
});

function recorder(model = DEFAULT_AGENT_MODEL) {
  return usageRecorder({
    source: memoryUsageSource(state),
    userId: USER,
    toolSlug: "interior-design",
    model,
    now,
  });
}

describe("usageRecorder", () => {
  it("writes one row per model turn with its tokens and the computed cost", async () => {
    const record = recorder();

    await record.modelTurn({ inputTokens: 12_000, outputTokens: 800 });
    await record.modelTurn({ inputTokens: 13_500, outputTokens: 120 });

    expect(state.usage).toEqual([
      {
        userId: USER,
        toolSlug: "interior-design",
        kind: "model",
        model: DEFAULT_AGENT_MODEL,
        inputTokens: 12_000,
        outputTokens: 800,
        costUsd: modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens: 12_000, outputTokens: 800 }),
        createdAt: "2026-11-30T10:00:00.000Z",
      },
      expect.objectContaining({ kind: "model", inputTokens: 13_500, outputTokens: 120 }),
    ]);
    expect(state.usage[0].costUsd).toBeGreaterThan(0);
  });

  it("keeps the tokens and a null cost for a model that has no price", async () => {
    await recorder("a-model-without-a-price").modelTurn({ inputTokens: 900, outputTokens: 50 });

    expect(state.usage).toEqual([
      expect.objectContaining({
        kind: "model",
        model: "a-model-without-a-price",
        inputTokens: 900,
        outputTokens: 50,
        costUsd: null,
      }),
    ]);
  });

  it("writes one row per render at the fixed price, without tokens", async () => {
    await recorder().render();

    expect(state.usage).toEqual([
      {
        userId: USER,
        toolSlug: "interior-design",
        kind: "render",
        model: null,
        inputTokens: null,
        outputTokens: null,
        costUsd: 0.03,
        createdAt: "2026-11-30T10:00:00.000Z",
      },
    ]);
  });

  it("writes a render made with a paid project as a project-render, which the free allowance does not count", async () => {
    await recorder().render({ project: true });

    expect(state.usage).toEqual([expect.objectContaining({ kind: "project-render", costUsd: 0.03 })]);
    expect(await memoryUsageSource(state).countRenders(USER, "2026-11-01T00:00:00.000Z")).toBe(0);
    expect(await memoryUsageSource(state).spendSince("2026-11-30")).toBeCloseTo(0.03);
  });

  it("never throws: a row that cannot be written is logged, without its contents", async () => {
    state.down = true;
    const record = recorder();

    await expect(record.modelTurn({ inputTokens: 1, outputTokens: 1 })).resolves.toBeUndefined();
    await expect(record.render()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(USER);
  });

  it("does nothing, quietly, when there is nowhere to record", async () => {
    const record = usageRecorder({ source: null, userId: USER, toolSlug: "interior-design", model: "m" });

    await record.modelTurn({ inputTokens: 1, outputTokens: 1 });
    await record.render();

    expect(logged).not.toHaveBeenCalled();
  });
});
