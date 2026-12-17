import { settings } from "@/agent/test-helpers";
import type { RenderedItem } from "@/agent/events";
import { emptyMemoryState, type MemoryState } from "./memory-source";
import type { SaveDesignInput, StoredDesignWithItems } from "./types";

// Helpers shared by the tests of the design history. Nothing here talks to a
// real service.

export const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const BEN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

export const PHOTO_URL = "https://v3.fal.media/files/a/room-photo.jpg";
export const RENDER_URL = "https://v3.fal.media/files/b/render.jpg";

export const ITEMS: RenderedItem[] = [
  {
    productId: "navy-velvet-sofa-gb",
    name: "Navy velvet three-seater sofa with chrome sled legs",
    price: 683,
    quantity: 1,
    illustrative: true,
  },
  {
    productId: "not-in-the-catalogue",
    name: "Round white marble coffee table with chrome frame",
    price: 213,
    quantity: 2,
    illustrative: true,
  },
];

export function saveInput(patch: Partial<SaveDesignInput> = {}): SaveDesignInput {
  return {
    userId: ANNA,
    toolSlug: "interior-design",
    settings: settings({ roomType: "Living room", style: "japandi" }),
    photoUrl: PHOTO_URL,
    renderUrl: RENDER_URL,
    items: ITEMS,
    total: 1109,
    currency: "GBP",
    ...patch,
  };
}

let counter = 0;

/** A design row as the store would have saved it. */
export function design(patch: Partial<StoredDesignWithItems> = {}): StoredDesignWithItems {
  counter += 1;
  const id = patch.id ?? `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  const userId = patch.userId ?? ANNA;
  return {
    id,
    userId,
    toolSlug: "interior-design",
    settings: settings({ roomType: "Living room", style: "japandi" }),
    title: "Living room, Japandi",
    photoPath: `${userId}/${id}/photo.jpg`,
    renderPath: `${userId}/${id}/render.jpg`,
    stored: true,
    total: 896,
    currency: "GBP",
    createdAt: "2026-11-20T10:00:00.000Z",
    projectId: null,
    room: null,
    preview: false,
    items: [
      {
        id: `${id.slice(0, -1)}a`,
        position: 0,
        productId: "navy-velvet-sofa-gb",
        name: "Navy velvet three-seater sofa with chrome sled legs",
        category: "sofa",
        price: 683,
        quantity: 1,
        currency: "GBP",
        illustrative: true,
        retailer: null,
        url: null,
      },
      {
        id: `${id.slice(0, -1)}b`,
        position: 1,
        productId: "white-marble-coffee-table-gb",
        name: "Round white marble coffee table with chrome frame",
        category: "table",
        price: 213,
        quantity: 1,
        currency: "GBP",
        illustrative: true,
        retailer: null,
        url: null,
      },
    ],
    ...patch,
  };
}

export function jpeg(bytes = 8): Blob {
  return new Blob([new Uint8Array(bytes).fill(7)], { type: "image/jpeg" });
}

/** A state holding the given designs, each with its two pictures in the bucket. */
export function stateWith(designs: StoredDesignWithItems[]): MemoryState {
  const state = emptyMemoryState();
  for (const row of designs) {
    state.designs.push(row);
    for (const path of [row.photoPath, row.renderPath]) {
      if (path !== null) {
        state.pictures.set(path, jpeg());
      }
    }
  }
  return state;
}
