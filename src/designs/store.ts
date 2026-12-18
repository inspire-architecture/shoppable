import "server-only";
import { randomUUID } from "node:crypto";
import { describeFailure } from "@/agent/log";
import { loadCatalog } from "@/catalog/live";
import type { Catalog } from "@/catalog/types";
import { getStyle } from "@/tools/styles";
import { getTool } from "@/tools/registry";
import { getBillingRecords } from "@/billing/current-source";
import type { BillingSource } from "@/billing/source";
import { getAccountSource } from "./current-source";
import { fetchRemotePicture, PictureCopyError, picturePath } from "./pictures";
import { designShownFull, resizeToPreview } from "./preview";
import type { AccountSource } from "./source";
import {
  DISPLAY_NAME_MAX,
  isDesignId,
  type Market,
  MARKETS,
  type PictureKind,
  type Profile,
  type SaveDesignInput,
  type StoredDesign,
  type StoredDesignWithItems,
  type StoredItem,
} from "./types";

// The rules of the design history. Every function takes the user's id from
// its caller, and every caller takes it from the server session (getSession),
// never from a form, a query string or a request body.

export type StoreDeps = {
  /** Where the data lives. The Supabase project unless a test passes its own. */
  source?: AccountSource;
  /** The paid projects; null while payments are off. Read from the env when left out. */
  billing?: BillingSource | null;
  now?: () => Date;
  /** The catalogue the design's products came from; the market's own when left out. */
  catalog?: Catalog;
};

async function sourceOf(deps: StoreDeps): Promise<AccountSource> {
  const source = deps.source ?? (await getAccountSource());
  if (source === null) {
    throw new Error("Accounts are not configured");
  }
  return source;
}

export const DESIGNS_PER_PAGE = 12;
const MAX_PAGE_SIZE = 48;

/** "Living room, Japandi", or the tool's name when the brief names no room. */
function titleOf(input: SaveDesignInput): string {
  const room = input.settings.roomType?.trim() ?? "";
  const style = input.settings.style === null ? undefined : getStyle(input.settings.style)?.name;
  if (room !== "") {
    return style ? `${room}, ${style}` : room;
  }
  return getTool(input.toolSlug)?.name ?? input.toolSlug;
}

function describeCopyFailure(error: unknown): string {
  return error instanceof PictureCopyError ? error.message : describeFailure(error);
}

/**
 * Keeps a finished design in the user's history. The image service deletes
 * its files after a day, so the room photo and the render are first copied
 * into the private bucket, under the user's own folder.
 *
 * If a picture cannot be copied, the design is saved all the same, without
 * pictures and with `stored: false`, and the failure is logged without the
 * address of any picture. If the design itself cannot be saved, the copied
 * pictures are removed again and the error is thrown; the caller decides what
 * the user sees (a render that was made is still shown).
 */
export async function saveDesign(
  input: SaveDesignInput,
  deps: StoreDeps = {},
): Promise<{ id: string; stored: boolean }> {
  const source = await sourceOf(deps);
  const id = randomUUID();
  const createdAt = (deps.now?.() ?? new Date()).toISOString();

  const copied: string[] = [];
  const paths: Record<PictureKind, string | null> = { photo: null, render: null };
  let stored = true;
  try {
    const wanted: [PictureKind, string | null][] = [
      ["photo", input.photoUrl],
      ["render", input.renderUrl],
    ];
    for (const [kind, url] of wanted) {
      if (url === null) {
        continue;
      }
      const picture = await fetchRemotePicture(url);
      const path = picturePath(input.userId, id, kind, picture.type);
      await source.putPicture(path, picture);
      copied.push(path);
      paths[kind] = path;
    }
  } catch (error) {
    stored = false;
    paths.photo = null;
    paths.render = null;
    // Never the error's own message: a storage error can quote an address.
    console.error(`A design's pictures could not be copied to storage: ${describeCopyFailure(error)}`);
    await source.removePictures(copied.splice(0)).catch(() => {});
  }

  const design: StoredDesign = {
    id,
    userId: input.userId,
    toolSlug: input.toolSlug,
    settings: input.settings,
    title: titleOf(input),
    photoPath: paths.photo,
    renderPath: paths.render,
    stored,
    total: input.total,
    currency: input.currency,
    createdAt,
    // A project and a room are added by attach_design, never on insert.
    projectId: null,
    room: null,
    preview: input.preview ?? false,
  };
  const catalog = deps.catalog ?? (await loadCatalog(input.currency === "EUR" ? "DE" : "GB"));
  const items: StoredItem[] = input.items.map((item, position) => {
    const product = catalog.get(item.productId);
    return {
      id: randomUUID(),
      position,
      productId: item.productId,
      name: item.name,
      category: product?.category ?? null,
      price: item.price,
      quantity: item.quantity,
      currency: input.currency,
      illustrative: item.illustrative,
      retailer: product?.retailer ?? null,
      url: product?.url ?? null,
    };
  });

  try {
    await source.insertDesign(design, items);
  } catch (error) {
    await source.removePictures(copied).catch(() => {});
    throw error;
  }
  return { id, stored };
}

/**
 * A page of the user's designs, newest first. `next` is the cursor of the
 * following page (the date of the last design shown), or null on the last one.
 */
export async function listDesigns(
  userId: string,
  options: { limit: number; before: string | null },
  deps: StoreDeps = {},
): Promise<{ designs: StoredDesign[]; next: string | null }> {
  const source = await sourceOf(deps);
  const limit = Math.min(Math.max(Math.floor(options.limit) || DESIGNS_PER_PAGE, 1), MAX_PAGE_SIZE);
  const before = parseCursor(options.before);
  // One more than asked for tells whether there is another page.
  const rows = await source.listDesigns(userId, { limit: limit + 1, before });
  const designs = rows.slice(0, limit);
  return {
    designs,
    next: rows.length > limit ? (designs.at(-1)?.createdAt ?? null) : null,
  };
}

/** The user's designs of one paid project, oldest first; empty for an id that is not one. */
export async function listProjectDesigns(
  userId: string,
  projectId: string,
  deps: StoreDeps = {},
): Promise<StoredDesign[]> {
  if (!isDesignId(projectId)) {
    return [];
  }
  const source = await sourceOf(deps);
  const rows = await source.listProjectDesigns(userId, projectId);
  return rows.filter((design) => design.userId === userId && design.projectId === projectId);
}

/** A cursor from a query string: an ISO timestamp, or nothing. */
export function parseCursor(raw: string | null | undefined): string | null {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(raw)) {
    return null;
  }
  const time = Date.parse(raw);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

/** The user's own design with its list, or null. Another user's design is null too. */
export async function getDesign(
  userId: string,
  id: string,
  deps: StoreDeps = {},
): Promise<StoredDesignWithItems | null> {
  if (!isDesignId(id)) {
    return null;
  }
  const source = await sourceOf(deps);
  const design = await source.getDesign(userId, id);
  // The source already filters by user; this is the second lock on the door.
  return design !== null && design.userId === userId ? design : null;
}

/**
 * A picture of the user's own design, read from the private bucket, or null:
 * when the user has no such design, when its pictures were not kept, and when
 * the stored path does not lie in the user's own folder.
 *
 * A render that is not paid for (see `designShownFull`) is served at preview
 * size, and its full size is not served at all. The room photo is the
 * customer's own upload and is always served as it is.
 */
export async function openDesignPicture(
  userId: string,
  id: string,
  kind: PictureKind,
  size: "shown" | "full" = "shown",
  deps: StoreDeps = {},
): Promise<Response | null> {
  const design = await getDesign(userId, id, deps);
  if (design === null || !design.stored) {
    return null;
  }
  const path = kind === "photo" ? design.photoPath : design.renderPath;
  if (path === null || !path.startsWith(`${userId}/`) || path.split("/").includes("..")) {
    return null;
  }
  let full = true;
  if (kind === "render" && (design.preview || design.projectId !== null)) {
    // Read with the switch ignored: what was paid for stays full size while selling is paused.
    const billing = deps.billing === undefined ? await getBillingRecords() : deps.billing;
    const project = billing === null ? null : await billing.getProjectForDesign(design.id);
    full = designShownFull(design, project);
  }
  if (!full && size === "full") {
    return null;
  }
  const source = await sourceOf(deps);
  const picture = await source.openPicture(userId, path);
  if (picture === null || full) {
    return picture;
  }
  const small = await resizeToPreview(new Uint8Array(await picture.arrayBuffer()));
  return new Response(new Blob([small as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }), {
    headers: { "content-type": "image/jpeg" },
  });
}

/** Deletes the user's own design and its pictures. False when there is no such design. */
export async function deleteDesign(userId: string, id: string, deps: StoreDeps = {}): Promise<boolean> {
  if (!isDesignId(id)) {
    return false;
  }
  const source = await sourceOf(deps);
  const removed = await source.deleteDesign(userId, id);
  if (removed === null) {
    return false;
  }
  const paths = [removed.photoPath, removed.renderPath].filter((path): path is string => path !== null);
  try {
    await source.removePictures(paths);
  } catch (error) {
    console.error(`A deleted design's pictures could not be removed: ${describeFailure(error)}`);
  }
  return true;
}

/**
 * Deletes the account: the pictures first, then the user, whose profile,
 * designs and items the database removes with it (event rows stay, without
 * the user). If the pictures cannot be removed the account is kept, so that
 * the user can try again and nothing is left behind where nobody would look.
 */
export async function deleteAccount(userId: string, deps: StoreDeps = {}): Promise<boolean> {
  const source = await sourceOf(deps);
  try {
    await source.removeAllPictures(userId);
    return await source.deleteUser(userId);
  } catch (error) {
    console.error(`An account could not be deleted: ${describeFailure(error)}`);
    return false;
  }
}

/** How many designs the user has made since the first of this month (UTC). */
export async function designsThisMonth(userId: string, deps: StoreDeps = {}): Promise<number> {
  const source = await sourceOf(deps);
  const now = deps.now?.() ?? new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return source.countDesigns(userId, monthStart.toISOString());
}

/** The user's profile, or the defaults when the row does not exist yet. */
export async function getProfile(userId: string, deps: StoreDeps = {}): Promise<Profile> {
  const source = await sourceOf(deps);
  return (
    (await source.getProfile(userId)) ?? {
      displayName: null,
      market: "GB",
      createdAt: (deps.now?.() ?? new Date()).toISOString(),
    }
  );
}

export type ProfileUpdateResult = "ok" | "name-too-long" | "bad-market" | "failed";

export async function updateProfile(
  userId: string,
  input: { displayName: string; market: string },
  deps: StoreDeps = {},
): Promise<ProfileUpdateResult> {
  const name = input.displayName.trim().replace(/\s+/g, " ");
  if (Array.from(name).length > DISPLAY_NAME_MAX) {
    return "name-too-long";
  }
  if (!(MARKETS as readonly string[]).includes(input.market)) {
    return "bad-market";
  }
  const source = await sourceOf(deps);
  try {
    await source.saveProfile(userId, {
      displayName: name === "" ? null : name,
      market: input.market as Market,
    });
    return "ok";
  } catch (error) {
    console.error(`A profile could not be saved: ${describeFailure(error)}`);
    return "failed";
  }
}
