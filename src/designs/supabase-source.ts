import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AccountSource } from "./source";
import type { Profile, StoredDesign, StoredDesignWithItems, StoredItem } from "./types";

// The account data of the Supabase project. `user` is the client that acts as
// the signed-in visitor: row-level security applies to everything it does, and
// on top of that every query here names the user's id. `service` holds the
// service-role key and is used for writing designs (customers may only read
// theirs, so that nobody can mark their own design as paid), for the pictures
// in the private bucket, and for deleting the user. Every service call names
// the user's id or checks that a path lies in the user's folder.
//
// Errors thrown here carry a fixed message. A database or storage message can
// quote a row or a path, so it is never passed on.

const BUCKET = "designs";
/** How long a signed address lives. It is used at once, on the server. */
const SIGNED_URL_SECONDS = 60;

const DESIGN_COLUMNS =
  "id, user_id, tool_slug, settings, title, photo_path, render_path, stored, total, currency, created_at, project_id, room, preview";
const ITEM_COLUMNS =
  "id, position, product_id, name, category, price, quantity, currency, illustrative, retailer, url";

const currency = z.enum(["GBP", "EUR"]).nullable().catch(null);

const settingsSchema = z
  .object({
    market: z.enum(["GB", "DE"]),
    roomType: z.string().nullable(),
    style: z.string().nullable(),
    budget: z.object({ max: z.number().nullable() }),
    requirements: z.string(),
  })
  .nullable()
  .catch(null);

const designRow = z.object({
  id: z.string(),
  user_id: z.string(),
  tool_slug: z.string(),
  settings: settingsSchema,
  title: z.string().nullable(),
  photo_path: z.string().nullable(),
  render_path: z.string().nullable(),
  stored: z.boolean(),
  total: z.coerce.number().nullable(),
  currency,
  created_at: z.string(),
  // Absent before migration 0003: a design is then free and full size.
  project_id: z.string().nullable().optional(),
  room: z.string().nullable().optional(),
  preview: z.boolean().nullable().optional(),
});

const itemRow = z.object({
  id: z.string().optional(),
  position: z.number(),
  product_id: z.string().nullable(),
  name: z.string(),
  category: z.string().nullable(),
  price: z.coerce.number().nullable(),
  quantity: z.number(),
  currency,
  illustrative: z.boolean(),
  retailer: z.string().nullable(),
  url: z.string().nullable(),
});

function iso(timestamp: string): string {
  const time = Date.parse(timestamp);
  return Number.isNaN(time) ? timestamp : new Date(time).toISOString();
}

function toDesign(raw: unknown): StoredDesign | null {
  const parsed = designRow.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const row = parsed.data;
  return {
    id: row.id,
    userId: row.user_id,
    toolSlug: row.tool_slug,
    settings: row.settings,
    title: row.title,
    photoPath: row.photo_path,
    renderPath: row.render_path,
    stored: row.stored,
    total: row.total,
    currency: row.currency,
    createdAt: iso(row.created_at),
    projectId: row.project_id ?? null,
    room: row.room ?? null,
    preview: row.preview === true,
  };
}

function toItems(raw: unknown): StoredItem[] {
  const parsed = z.array(itemRow).safeParse(raw);
  if (!parsed.success) {
    return [];
  }
  return parsed.data
    .map((row) => ({
      id: row.id ?? "",
      position: row.position,
      productId: row.product_id,
      name: row.name,
      category: row.category,
      price: row.price,
      quantity: row.quantity,
      currency: row.currency,
      illustrative: row.illustrative,
      retailer: row.retailer,
      url: row.url,
    }))
    .sort((a, b) => a.position - b.position);
}

export function supabaseSource(user: SupabaseClient, service: SupabaseClient | null): AccountSource {
  function serviceStorage() {
    if (service === null) {
      throw new Error("The service-role key is not set");
    }
    return service.storage.from(BUCKET);
  }

  return {
    async getProfile(userId) {
      const { data, error } = await user
        .from("profiles")
        .select("display_name, market, created_at")
        .eq("id", userId)
        .maybeSingle();
      if (error || !data) {
        return null;
      }
      const profile: Profile = {
        displayName: typeof data.display_name === "string" ? data.display_name : null,
        market: data.market === "DE" ? "DE" : "GB",
        createdAt: iso(String(data.created_at)),
      };
      return profile;
    },

    async saveProfile(userId, profile) {
      const { error } = await user
        .from("profiles")
        .upsert(
          { id: userId, display_name: profile.displayName, market: profile.market },
          { onConflict: "id" },
        );
      if (error) {
        throw new Error("The profile could not be saved");
      }
    },

    async insertDesign(design, items) {
      if (service === null) {
        throw new Error("The design could not be saved");
      }
      const { error } = await service.from("designs").insert({
        id: design.id,
        user_id: design.userId,
        tool_slug: design.toolSlug,
        settings: design.settings ?? {},
        title: design.title,
        photo_path: design.photoPath,
        render_path: design.renderPath,
        stored: design.stored,
        total: design.total,
        currency: design.currency,
        created_at: design.createdAt,
        preview: design.preview,
      });
      if (error) {
        throw new Error("The design could not be saved");
      }
      if (items.length === 0) {
        return;
      }
      const { error: itemsError } = await service.from("design_items").insert(
        items.map((item) => ({
          id: item.id,
          design_id: design.id,
          position: item.position,
          product_id: item.productId,
          name: item.name,
          category: item.category,
          price: item.price,
          quantity: item.quantity,
          currency: item.currency,
          illustrative: item.illustrative,
          retailer: item.retailer,
          url: item.url,
        })),
      );
      if (itemsError) {
        // A design without its list would be half a design: take it out again.
        await service.from("designs").delete().eq("id", design.id).eq("user_id", design.userId);
        throw new Error("The design's items could not be saved");
      }
    },

    async listDesigns(userId, { limit, before }) {
      let query = user.from("designs").select(DESIGN_COLUMNS).eq("user_id", userId);
      if (before !== null) {
        query = query.lt("created_at", before);
      }
      const { data, error } = await query.order("created_at", { ascending: false }).limit(limit);
      if (error || !Array.isArray(data)) {
        return [];
      }
      return data.map(toDesign).filter((design): design is StoredDesign => design !== null);
    },

    async listProjectDesigns(userId, projectId) {
      const { data, error } = await user
        .from("designs")
        .select(DESIGN_COLUMNS)
        .eq("user_id", userId)
        .eq("project_id", projectId)
        .order("created_at", { ascending: true });
      if (error || !Array.isArray(data)) {
        return [];
      }
      return data.map(toDesign).filter((design): design is StoredDesign => design !== null);
    },

    async countDesigns(userId, since) {
      const { count, error } = await user
        .from("designs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", since);
      return error || typeof count !== "number" ? 0 : count;
    },

    async getDesign(userId, id) {
      const { data, error } = await user
        .from("designs")
        .select(`${DESIGN_COLUMNS}, design_items(${ITEM_COLUMNS})`)
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error || !data) {
        return null;
      }
      const design = toDesign(data);
      if (design === null) {
        return null;
      }
      const found: StoredDesignWithItems = {
        ...design,
        items: toItems((data as { design_items?: unknown }).design_items),
      };
      return found;
    },

    async deleteDesign(userId, id) {
      const { data, error } = await user
        .from("designs")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select(DESIGN_COLUMNS)
        .maybeSingle();
      return error || !data ? null : toDesign(data);
    },

    async putPicture(path, picture) {
      const { error } = await serviceStorage().upload(path, picture, {
        contentType: picture.type,
        upsert: false,
      });
      if (error) {
        throw new Error("The picture could not be stored");
      }
    },

    async openPicture(userId, path) {
      // Customers cannot read the bucket themselves (migration 0003), so that
      // a paid-for picture is only ever served through the picture route. The
      // path must lie in the user's own folder before the service role signs it.
      if (service === null || !path.startsWith(`${userId}/`) || path.split("/").includes("..")) {
        return null;
      }
      const { data, error } = await service.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
      if (error || !data?.signedUrl) {
        return null;
      }
      try {
        const response = await fetch(data.signedUrl, {
          redirect: "error",
          cache: "no-store",
          credentials: "omit",
        });
        if (!response.ok) {
          await response.body?.cancel();
          return null;
        }
        return response;
      } catch {
        return null;
      }
    },

    async removePictures(paths) {
      if (paths.length === 0) {
        return;
      }
      const { error } = await serviceStorage().remove(paths);
      if (error) {
        throw new Error("The pictures could not be removed");
      }
    },

    async removeAllPictures(userId) {
      const storage = serviceStorage();
      // Objects are <user id>/<design id>/<file>: list the design folders,
      // then the files of each.
      const { data: folders, error } = await storage.list(userId, { limit: 1000 });
      if (error || !Array.isArray(folders)) {
        throw new Error("The pictures could not be removed");
      }
      const paths: string[] = [];
      for (const folder of folders) {
        const { data: files, error: filesError } = await storage.list(`${userId}/${folder.name}`, {
          limit: 1000,
        });
        if (filesError || !Array.isArray(files)) {
          throw new Error("The pictures could not be removed");
        }
        paths.push(...files.map((file) => `${userId}/${folder.name}/${file.name}`));
      }
      if (paths.length === 0) {
        return;
      }
      const { error: removeError } = await storage.remove(paths);
      if (removeError) {
        throw new Error("The pictures could not be removed");
      }
    },

    async deleteUser(userId) {
      if (service === null) {
        return false;
      }
      const { error } = await service.auth.admin.deleteUser(userId);
      return !error;
    },
  };
}
