import "server-only";
import { DEV_USER } from "@/auth/dev-fake";
import type { DevFakeMode } from "@/auth/env";
import { emptyUsageMemory, memoryUsageSource, type UsageMemory } from "./memory-source";
import { renderCostUsd } from "./prices";
import type { UsageSource } from "./source";

// The usage half of the development-only fake data source: the made-up
// person's renders, so that the workspace can show what is left of the free
// allowance. It is reached only through devFakeMode() in src/auth/env.ts,
// which refuses it in a production build. Nothing is saved between restarts.

/** Days before today on which the made-up person made a picture, by mode. */
const RENDER_DAYS_AGO: Partial<Record<DevFakeMode, number[]>> = {
  // The same days as the made-up designs of src/designs/dev-source.ts.
  designs: [1, 9, 34, 41, 61, 75],
  admin: [1, 9, 34, 41, 61, 75],
  "admin-billing": [1, 9, 34, 41, 61, 75],
  // Three today: the month's free designs are always used up.
  quota: [0, 0, 0, 34, 41, 61],
};

function seed(mode: DevFakeMode): UsageMemory {
  const state = emptyUsageMemory();
  for (const daysAgo of RENDER_DAYS_AGO[mode] ?? []) {
    state.usage.push({
      userId: DEV_USER.id,
      toolSlug: "interior-design",
      kind: "render",
      model: null,
      inputTokens: null,
      outputTokens: null,
      costUsd: renderCostUsd(),
      createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    });
  }
  return state;
}

// Kept on globalThis so that the state survives the module reloads of `next dev`.
const holder = globalThis as { __devUsageState?: { mode: DevFakeMode; state: UsageMemory } };

export function devUsageSource(mode: DevFakeMode): UsageSource {
  if (holder.__devUsageState?.mode !== mode) {
    holder.__devUsageState = { mode, state: seed(mode) };
  }
  return memoryUsageSource(holder.__devUsageState.state);
}
