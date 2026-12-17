import type { RenderedItem } from "@/agent/events";
import type { ToolSettings } from "@/tools/types";

// The shapes of an account's data as the site uses them. This file has no
// server code in it.

export type Market = "GB" | "DE";
export type Currency = "GBP" | "EUR";

export const MARKETS: readonly Market[] = ["GB", "DE"];

export type Profile = {
  displayName: string | null;
  market: Market;
  /** ISO timestamp. */
  createdAt: string;
};

export const DISPLAY_NAME_MAX = 80;

/** One line of a saved design's shopping list. */
export type StoredItem = {
  /** The row's id, made on the server. A link to the retailer goes by it: /go/<id>. */
  id: string;
  position: number;
  productId: string | null;
  name: string;
  category: string | null;
  /** The price of one piece. */
  price: number | null;
  quantity: number;
  currency: Currency | null;
  /** True for a product of the demo catalogue, which no retailer sells. */
  illustrative: boolean;
  retailer: string | null;
  url: string | null;
};

/** A design a user generated, as kept in their history. */
export type StoredDesign = {
  id: string;
  userId: string;
  toolSlug: string;
  /** The brief the design was made with. */
  settings: ToolSettings | null;
  title: string | null;
  /** Paths in the private bucket; null when the pictures were not kept. */
  photoPath: string | null;
  renderPath: string | null;
  /** False when copying the pictures into storage failed. */
  stored: boolean;
  total: number | null;
  currency: Currency | null;
  /** ISO timestamp. */
  createdAt: string;
  /** The paid project the design was made with; null for a free design. */
  projectId: string | null;
  /** The room of the project it belongs to. */
  room: string | null;
  /** A free design made while payments are on: shown at preview size unless paid. */
  preview: boolean;
};

export type StoredDesignWithItems = StoredDesign & { items: StoredItem[] };

export type SaveDesignInput = {
  /** From the server session. Never from the request body. */
  userId: string;
  toolSlug: string;
  settings: ToolSettings;
  /** Where the image service keeps the room photo for a day, if there was one. */
  photoUrl: string | null;
  /** Where the image service keeps the render for a day. */
  renderUrl: string;
  items: RenderedItem[];
  total: number;
  currency: Currency;
  /** Saved as a free preview: set while payments are on and no project paid for it. */
  preview?: boolean;
};

export type PictureKind = "photo" | "render";

export function isPictureKind(value: string | null): value is PictureKind {
  return value === "photo" || value === "render";
}

/** A design id is a UUID. Anything else is not looked up at all. */
export function isDesignId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
