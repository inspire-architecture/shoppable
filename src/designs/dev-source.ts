import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DEV_USER } from "@/auth/dev-fake";
import type { DevFakeMode } from "@/auth/env";
import { getAllDesigns } from "@/content/designs";
import { emptyMemoryState, type MemoryState, memorySource } from "./memory-source";
import type { AccountSource } from "./source";
import type { StoredDesignWithItems } from "./types";

// The data half of the development-only fake data source: a made-up person
// with, in every mode but "empty" and "signed-out", six designs built from the
// example designs in public/designs. It is reached only through devFakeMode() in src/auth/env.ts,
// which refuses it in a production build. Nothing is saved between restarts.

/** The tool each made-up design is said to have been made with. */
const TOOL_OF: Record<string, string> = {
  "box-room-home-office": "office-design",
  "compact-living-room": "interior-design",
  "dated-apartment-refresh": "style-transfer",
  "dining-room-makeover": "furniture-changer",
  "empty-flat-living-room": "virtual-staging",
  "small-bedroom-refresh": "interior-design",
};

/** Days before today on which the made-up designs were made, newest first. */
const DAYS_AGO = [1, 9, 34, 41, 61, 75];

function uuid(index: number): string {
  return `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
}

function seed(mode: DevFakeMode): MemoryState {
  const state = emptyMemoryState();
  state.profiles.set(DEV_USER.id, {
    displayName: DEV_USER.name,
    market: "GB",
    createdAt: new Date(Date.now() - 70 * 86_400_000).toISOString(),
  });
  if (mode === "empty" || mode === "signed-out") {
    return state;
  }
  getAllDesigns().forEach((example, index) => {
    const made = new Date(Date.now() - DAYS_AGO[index % DAYS_AGO.length] * 86_400_000);
    const design: StoredDesignWithItems = {
      id: uuid(index),
      projectId: null,
      room: null,
      preview: false,
      userId: DEV_USER.id,
      toolSlug: TOOL_OF[example.slug] ?? "interior-design",
      settings: {
        market: example.country,
        roomType: example.roomType,
        style: null,
        budget: { max: null },
        requirements: "",
      },
      title: `${example.roomType}, ${example.style}`,
      // Read from public/designs by readExamplePicture below.
      photoPath: `${DEV_USER.id}/${example.slug}/before.jpg`,
      renderPath: `${DEV_USER.id}/${example.slug}/after.jpg`,
      stored: true,
      total: example.items.reduce((sum, item) => sum + (item.price ?? 0) * item.quantity, 0),
      currency: example.currency,
      createdAt: made.toISOString(),
      items: example.items.map((item, position) => ({
        id: uuid(1000 + index * 100 + position),
        position,
        productId: null,
        name: item.name,
        category: item.category,
        price: item.price,
        quantity: item.quantity,
        currency: example.currency,
        illustrative: true,
        retailer: null,
        url: null,
      })),
    };
    state.designs.push(design);
  });
  return state;
}

/** Serves `<user>/<example slug>/<before|after>.jpg` from public/designs. */
async function readExamplePicture(path: string): Promise<Blob | null> {
  const match = /^[0-9a-f-]+\/([a-z0-9-]+)\/(before|after)\.jpg$/.exec(path);
  if (!match || !getAllDesigns().some((example) => example.slug === match[1])) {
    return null;
  }
  try {
    const bytes = await readFile(join(process.cwd(), "public", "designs", match[1], `${match[2]}.jpg`));
    return new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
  } catch {
    return null;
  }
}

// Kept on globalThis so that the state survives the module reloads of
// `next dev`: a design deleted in the browser stays deleted until a restart.
const holder = globalThis as { __devAccountState?: { mode: DevFakeMode; state: MemoryState } };

export function devAccountSource(mode: DevFakeMode): AccountSource {
  if (holder.__devAccountState?.mode !== mode) {
    holder.__devAccountState = { mode, state: seed(mode) };
  }
  return memorySource(holder.__devAccountState.state, readExamplePicture);
}
