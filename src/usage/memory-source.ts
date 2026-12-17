import type { LinkClick, LinkTarget, PageView, UsageEvent, UsageSource } from "./source";

export type UsageMemory = {
  usage: UsageEvent[];
  pageViews: PageView[];
  clicks: LinkClick[];
  /** Stored links of design items, by item id. */
  itemLinks: Map<string, LinkTarget>;
  /** When true every call throws, like a database that cannot be reached. */
  down: boolean;
};

export function emptyUsageMemory(): UsageMemory {
  return { usage: [], pageViews: [], clicks: [], itemLinks: new Map(), down: false };
}

/** The event rows kept in memory, for the tests and the development fake. */
export function memoryUsageSource(state: UsageMemory = emptyUsageMemory()): UsageSource {
  const reach = () => {
    if (state.down) {
      throw new Error("The usage store cannot be reached");
    }
  };

  return {
    async countRenders(userId, since) {
      reach();
      return state.usage.filter(
        (event) => event.kind === "render" && event.userId === userId && event.createdAt >= since,
      ).length;
    },

    async spendSince(day) {
      reach();
      return state.usage
        .filter((event) => event.createdAt.slice(0, 10) >= day)
        .reduce((sum, event) => sum + (event.costUsd ?? 0), 0);
    },

    async insertUsage(event) {
      reach();
      state.usage.push({ ...event });
    },

    async insertPageView(view) {
      reach();
      state.pageViews.push({ ...view });
    },

    async findItemLink(itemId) {
      reach();
      return state.itemLinks.get(itemId) ?? null;
    },

    async insertClick(click) {
      reach();
      state.clicks.push({ ...click });
    },
  };
}
