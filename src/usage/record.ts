import "server-only";
import { describeFailure } from "@/agent/log";
import type { ModelTurnUsage } from "@/agent/loop";
import { modelCostUsd, renderCostUsd } from "./prices";
import type { UsageEvent, UsageSource } from "./source";

/**
 * Writes what one agent run costs: a row for every model turn, with its
 * tokens and the cost computed from the price table, and a row for every
 * picture, at the fixed price of a render. Recording never throws; a row that
 * cannot be written is logged and the run goes on.
 */
export function usageRecorder(input: {
  source: UsageSource | null;
  /** From the server session. */
  userId: string;
  toolSlug: string;
  model: string;
  now?: () => Date;
}) {
  async function write(event: Pick<UsageEvent, "kind" | "model" | "inputTokens" | "outputTokens" | "costUsd">) {
    if (input.source === null) {
      return;
    }
    try {
      await input.source.insertUsage({
        ...event,
        userId: input.userId,
        toolSlug: input.toolSlug,
        createdAt: (input.now?.() ?? new Date()).toISOString(),
      });
    } catch (error) {
      console.error(`[usage] a ${event.kind} row was not recorded: ${describeFailure(error)}`);
    }
  }

  return {
    modelTurn(usage: ModelTurnUsage): Promise<void> {
      return write({
        kind: "model",
        model: input.model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        costUsd: modelCostUsd(input.model, usage),
      });
    },
    /** A picture; with `project`, one made with a paid project, which the free allowance does not count. */
    render(options: { project?: boolean } = {}): Promise<void> {
      return write({
        kind: options.project ? "project-render" : "render",
        model: null,
        inputTokens: null,
        outputTokens: null,
        costUsd: renderCostUsd(),
      });
    },
  };
}

export type UsageRecorder = ReturnType<typeof usageRecorder>;
