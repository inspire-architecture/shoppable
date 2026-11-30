import type { SupabaseClient } from "@supabase/supabase-js";
import type { UsageSource } from "./source";

// The event rows of the Supabase project. `service` is the client with the
// service-role key: the event tables have row-level security on and no
// policy, so no other role can read or write them. It is only ever handed a
// user id taken from the server session.
//
// Errors thrown here carry a fixed message; a database message can quote a
// row, so it is never passed on.

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

export function supabaseUsageSource(service: SupabaseClient): UsageSource {
  return {
    async countRenders(userId, since) {
      const { count, error } = await service
        .from("usage_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("kind", "render")
        .gte("created_at", since);
      if (error || typeof count !== "number") {
        throw new Error("The usage count could not be read");
      }
      return count;
    },

    async spendSince(day) {
      // The view has one row per day, tool, kind and model: a handful for a day.
      const { data, error } = await service.from("admin_daily_usage").select("cost_usd").gte("day", day);
      if (error || !Array.isArray(data)) {
        throw new Error("The day's cost could not be read");
      }
      return data.reduce((sum, row) => {
        const cost = Number((row as { cost_usd?: unknown }).cost_usd ?? 0);
        return sum + (Number.isFinite(cost) ? cost : 0);
      }, 0);
    },

    async insertUsage(event) {
      const { error } = await service.from("usage_events").insert({
        user_id: event.userId,
        tool_slug: event.toolSlug,
        kind: event.kind,
        model: event.model,
        input_tokens: event.inputTokens,
        output_tokens: event.outputTokens,
        cost_usd: event.costUsd,
        created_at: event.createdAt,
      });
      if (error) {
        throw new Error("The usage could not be recorded");
      }
    },

    async insertPageView(view) {
      const { error } = await service.from("page_views").insert({
        path: view.path,
        referrer_host: view.referrerHost,
        country: view.country,
        visitor_hash: view.visitorHash,
        day: view.day,
        created_at: view.createdAt,
      });
      if (error) {
        throw new Error("The page view could not be recorded");
      }
    },

    async findItemLink(itemId) {
      const { data, error } = await service
        .from("design_items")
        .select("design_id, product_id, retailer, url")
        .eq("id", itemId)
        .maybeSingle();
      const url = text((data as { url?: unknown } | null)?.url);
      if (error || !data || url === null) {
        return null;
      }
      const row = data as Record<string, unknown>;
      return {
        url,
        designId: text(row.design_id),
        productId: text(row.product_id),
        retailer: text(row.retailer),
      };
    },

    async insertClick(click) {
      const { error } = await service.from("link_clicks").insert({
        user_id: click.userId,
        design_id: click.designId,
        product_id: click.productId,
        retailer: click.retailer,
        url: click.url,
        created_at: click.createdAt,
      });
      if (error) {
        throw new Error("The click could not be recorded");
      }
    },
  };
}
