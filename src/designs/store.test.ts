// @vitest-environment node
import sharp from "sharp";
import { emptyBillingState, memoryBillingSource, type BillingState } from "@/billing/memory-source";
import type { BillingSource } from "@/billing/source";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoCatalog } from "@/catalog/demo";
import { emptyMemoryState, type MemoryState, memorySource } from "./memory-source";
import type { AccountSource } from "./source";
import {
  deleteAccount,
  deleteDesign,
  designsThisMonth,
  getDesign,
  getProfile,
  listDesigns,
  listProjectDesigns,
  openDesignPicture,
  saveDesign,
  updateProfile,
} from "./store";
import { ANNA, BEN, design, jpeg, PHOTO_URL, RENDER_URL, saveInput, stateWith } from "./test-helpers";

const fetchMock = vi.fn<typeof fetch>();
let errorLog: ReturnType<typeof vi.spyOn>;
let state: MemoryState;
let source: AccountSource;

function picture(type = "image/jpeg", status = 200): Response {
  return new Response(jpeg(), { status, headers: { "content-type": type } });
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => picture());
  vi.stubGlobal("fetch", fetchMock);
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
  state = emptyMemoryState();
  source = memorySource(state);
});

afterEach(() => {
  vi.unstubAllGlobals();
  errorLog.mockRestore();
});

describe("saveDesign", () => {
  it("copies the photo and the render into the user's folder and saves the design with its list", async () => {
    const result = await saveDesign(saveInput(), { source, now: () => new Date("2026-11-30T12:00:00Z") });

    expect(result.stored).toBe(true);
    expect(result.id).toMatch(/^[0-9a-f-]{36}$/);
    expect([...state.pictures.keys()].sort()).toEqual([
      `${ANNA}/${result.id}/photo.jpg`,
      `${ANNA}/${result.id}/render.jpg`,
    ]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([PHOTO_URL, RENDER_URL]);

    const saved = state.designs[0];
    expect(saved).toMatchObject({
      id: result.id,
      userId: ANNA,
      toolSlug: "interior-design",
      title: "Living room, Japandi",
      photoPath: `${ANNA}/${result.id}/photo.jpg`,
      renderPath: `${ANNA}/${result.id}/render.jpg`,
      stored: true,
      total: 1109,
      currency: "GBP",
      createdAt: "2026-11-30T12:00:00.000Z",
    });
    expect(saved.settings).toMatchObject({ market: "GB", roomType: "Living room", style: "japandi" });
  });

  it("keeps the list in order, with the category, retailer and link of each catalogue product", async () => {
    const sofa = demoCatalog.get("navy-velvet-sofa-gb");
    expect(sofa).toBeDefined();

    await saveDesign(saveInput(), { source });

    expect(state.designs[0].items).toEqual([
      {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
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
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        position: 1,
        productId: "not-in-the-catalogue",
        name: "Round white marble coffee table with chrome frame",
        category: null,
        price: 213,
        quantity: 2,
        currency: "GBP",
        illustrative: true,
        retailer: null,
        url: null,
      },
    ]);
    // Every item has an id of its own: a link to a retailer goes by it.
    const ids = state.designs[0].items.map((item) => item.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("names a design after the tool when the brief has no room type", async () => {
    await saveDesign(
      saveInput({ toolSlug: "virtual-staging", settings: { ...saveInput().settings, roomType: null, style: null } }),
      { source },
    );

    expect(state.designs[0].title).toBe("Virtual Staging");
  });

  it("saves a design that had no room photo with the render only", async () => {
    const result = await saveDesign(saveInput({ photoUrl: null }), { source });

    expect(result.stored).toBe(true);
    expect(state.designs[0].photoPath).toBeNull();
    expect(state.designs[0].renderPath).toBe(`${ANNA}/${result.id}/render.jpg`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("still saves the design, flagged, when the storage refuses a picture", async () => {
    const failing: AccountSource = {
      ...source,
      putPicture: vi.fn(async (path: string, blob: Blob) => {
        if (path.endsWith("render.jpg")) {
          throw new Error(`bucket refused ${RENDER_URL}`);
        }
        await source.putPicture(path, blob);
      }),
    };

    const result = await saveDesign(saveInput(), { source: failing });

    expect(result.stored).toBe(false);
    expect(state.designs).toHaveLength(1);
    expect(state.designs[0]).toMatchObject({
      id: result.id,
      stored: false,
      photoPath: null,
      renderPath: null,
      total: 1109,
    });
    expect(state.designs[0].items).toHaveLength(2);
    // The photo that did get in is taken out again: nothing is left half-kept.
    expect(state.pictures.size).toBe(0);
  });

  it("logs the failure without the address of a picture", async () => {
    const failing: AccountSource = {
      ...source,
      putPicture: async () => {
        throw new Error(`bucket refused ${RENDER_URL}`);
      },
    };

    await saveDesign(saveInput(), { source: failing });

    expect(errorLog).toHaveBeenCalledTimes(1);
    const logged = errorLog.mock.calls.flat().map(String).join(" ");
    expect(logged).toMatch(/could not be copied/);
    expect(logged).not.toContain("fal.media");
    expect(logged).not.toContain(RENDER_URL);
    expect(logged).not.toContain(PHOTO_URL);
    expect(logged).not.toContain("https://");
  });

  it("flags the design when the image service no longer has a picture", async () => {
    fetchMock.mockImplementation(async (url) => (url === RENDER_URL ? picture("image/jpeg", 404) : picture()));

    const result = await saveDesign(saveInput(), { source });

    expect(result.stored).toBe(false);
    expect(state.designs[0].stored).toBe(false);
    expect(state.pictures.size).toBe(0);
  });

  it("does not fetch a picture from anywhere but the image service", async () => {
    for (const renderUrl of [
      "https://evil.example/render.jpg",
      "http://v3.fal.media/render.jpg",
      "https://169.254.169.254/latest/meta-data",
      "file:///etc/passwd",
    ]) {
      fetchMock.mockClear();
      const result = await saveDesign(saveInput({ renderUrl, photoUrl: null }), { source });

      expect(result.stored, renderUrl).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("refuses what is not a picture, and a picture that is too large", async () => {
    fetchMock.mockImplementation(async () => picture("text/html"));
    expect((await saveDesign(saveInput(), { source })).stored).toBe(false);

    fetchMock.mockImplementation(async () => picture("image/svg+xml"));
    expect((await saveDesign(saveInput(), { source })).stored).toBe(false);

    fetchMock.mockImplementation(
      async () =>
        new Response(jpeg(), {
          headers: { "content-type": "image/jpeg", "content-length": String(40 * 1024 * 1024) },
        }),
    );
    expect((await saveDesign(saveInput(), { source })).stored).toBe(false);
    expect(state.pictures.size).toBe(0);
  });

  it("removes the copied pictures and fails when the design itself cannot be saved", async () => {
    const failing: AccountSource = {
      ...source,
      insertDesign: async () => {
        throw new Error("row-level security");
      },
    };

    await expect(saveDesign(saveInput(), { source: failing })).rejects.toThrow("row-level security");
    expect(state.pictures.size).toBe(0);
  });
});

describe("listDesigns", () => {
  beforeEach(() => {
    state = stateWith([
      design({ id: "00000000-0000-4000-8000-00000000000a", createdAt: "2026-11-10T10:00:00.000Z" }),
      design({ id: "00000000-0000-4000-8000-00000000000b", createdAt: "2026-11-25T10:00:00.000Z" }),
      design({ id: "00000000-0000-4000-8000-00000000000c", createdAt: "2026-11-18T10:00:00.000Z" }),
      design({ id: "00000000-0000-4000-8000-0000000000b1", userId: BEN, createdAt: "2026-11-26T10:00:00.000Z" }),
    ]);
    source = memorySource(state);
  });

  it("lists a user's own designs, newest first", async () => {
    const page = await listDesigns(ANNA, { limit: 12, before: null }, { source });

    expect(page.designs.map((row) => row.id.slice(-1))).toEqual(["b", "c", "a"]);
    expect(page.designs.every((row) => row.userId === ANNA)).toBe(true);
    expect(page.next).toBeNull();
  });

  it("pages with the date of the last design shown", async () => {
    const first = await listDesigns(ANNA, { limit: 2, before: null }, { source });
    expect(first.designs.map((row) => row.id.slice(-1))).toEqual(["b", "c"]);
    expect(first.next).toBe("2026-11-18T10:00:00.000Z");

    const second = await listDesigns(ANNA, { limit: 2, before: first.next }, { source });
    expect(second.designs.map((row) => row.id.slice(-1))).toEqual(["a"]);
    expect(second.next).toBeNull();
  });

  it("ignores a cursor that is not a date and keeps the page size within bounds", async () => {
    const page = await listDesigns(ANNA, { limit: 5000, before: "'; drop table designs; --" }, { source });

    expect(page.designs).toHaveLength(3);
  });
});

describe("listProjectDesigns", () => {
  const PROJECT = "33333333-3333-4333-8333-333333333333";

  it("lists the user's designs of one project, oldest first", async () => {
    state = stateWith([
      design({ id: "00000000-0000-4000-8000-00000000000a", projectId: PROJECT, room: "Kitchen", createdAt: "2026-11-20T10:00:00.000Z" }),
      design({ id: "00000000-0000-4000-8000-00000000000b", projectId: PROJECT, room: "Kitchen", createdAt: "2026-11-10T10:00:00.000Z" }),
      design({ id: "00000000-0000-4000-8000-00000000000c", createdAt: "2026-11-11T10:00:00.000Z" }),
      design({ id: "00000000-0000-4000-8000-0000000000b1", userId: BEN, projectId: PROJECT, createdAt: "2026-11-12T10:00:00.000Z" }),
    ]);
    source = memorySource(state);

    const rows = await listProjectDesigns(ANNA, PROJECT, { source });

    expect(rows.map((row) => row.id.slice(-1))).toEqual(["b", "a"]);
  });

  it("is empty for an id that is not a project id", async () => {
    expect(await listProjectDesigns(ANNA, "nope", { source })).toEqual([]);
  });
});

describe("getDesign", () => {
  const annas = design({ id: "00000000-0000-4000-8000-00000000000a" });
  const bens = design({ id: "00000000-0000-4000-8000-0000000000b1", userId: BEN });

  beforeEach(() => {
    state = stateWith([annas, bens]);
    source = memorySource(state);
  });

  it("returns a user's own design with its list", async () => {
    const found = await getDesign(ANNA, annas.id, { source });

    expect(found?.id).toBe(annas.id);
    expect(found?.items).toHaveLength(2);
  });

  it("does not return another user's design", async () => {
    expect(await getDesign(ANNA, bens.id, { source })).toBeNull();
    expect(await getDesign(BEN, annas.id, { source })).toBeNull();
  });

  it("does not look up anything that is not a design id", async () => {
    const spy = vi.spyOn(source, "getDesign");

    for (const id of ["", "1", "../etc", "00000000-0000-4000-8000-00000000000a' or '1'='1"]) {
      expect(await getDesign(ANNA, id, { source })).toBeNull();
    }
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("deleteDesign", () => {
  const annas = design({ id: "00000000-0000-4000-8000-00000000000a" });
  const bens = design({ id: "00000000-0000-4000-8000-0000000000b1", userId: BEN });

  beforeEach(() => {
    state = stateWith([annas, bens]);
    source = memorySource(state);
  });

  it("deletes a user's own design and its pictures", async () => {
    expect(await deleteDesign(ANNA, annas.id, { source })).toBe(true);

    expect(state.designs.map((row) => row.id)).toEqual([bens.id]);
    expect([...state.pictures.keys()].every((path) => path.startsWith(`${BEN}/`))).toBe(true);
  });

  it("does not delete another user's design or pictures", async () => {
    expect(await deleteDesign(ANNA, bens.id, { source })).toBe(false);

    expect(state.designs).toHaveLength(2);
    expect(state.pictures.size).toBe(4);
  });

  it("still deletes the design when its pictures cannot be removed, and logs that", async () => {
    const failing: AccountSource = {
      ...source,
      removePictures: async () => {
        throw new Error("storage down");
      },
    };

    expect(await deleteDesign(ANNA, annas.id, { source: failing })).toBe(true);
    expect(state.designs.map((row) => row.id)).toEqual([bens.id]);
    expect(errorLog).toHaveBeenCalledTimes(1);
  });
});

describe("deleteAccount", () => {
  const annas = design({ id: "00000000-0000-4000-8000-00000000000a" });
  const bens = design({ id: "00000000-0000-4000-8000-0000000000b1", userId: BEN });

  beforeEach(() => {
    state = stateWith([annas, bens]);
    state.profiles.set(ANNA, { displayName: "Anna", market: "GB", createdAt: "2026-11-01T00:00:00.000Z" });
    state.profiles.set(BEN, { displayName: "Ben", market: "DE", createdAt: "2026-11-01T00:00:00.000Z" });
    source = memorySource(state);
  });

  it("removes the user's pictures, designs and profile, and nobody else's", async () => {
    expect(await deleteAccount(ANNA, { source })).toBe(true);

    expect(state.deletedUsers).toEqual([ANNA]);
    expect(state.designs.map((row) => row.userId)).toEqual([BEN]);
    expect([...state.pictures.keys()].every((path) => path.startsWith(`${BEN}/`))).toBe(true);
    expect(state.pictures.size).toBe(2);
    expect(state.profiles.has(ANNA)).toBe(false);
    expect(state.profiles.has(BEN)).toBe(true);
  });

  it("keeps the account when the pictures cannot be removed, so nothing is left behind unseen", async () => {
    const failing: AccountSource = {
      ...source,
      removeAllPictures: async () => {
        throw new Error("storage down");
      },
    };

    expect(await deleteAccount(ANNA, { source: failing })).toBe(false);
    expect(state.deletedUsers).toEqual([]);
    expect(state.designs).toHaveLength(2);
  });

  it("reports when the auth service does not delete the user", async () => {
    const failing: AccountSource = { ...source, deleteUser: async () => false };

    expect(await deleteAccount(ANNA, { source: failing })).toBe(false);
  });
});

describe("designsThisMonth", () => {
  it("counts the designs made since the first of the month, in UTC", async () => {
    state = stateWith([
      design({ createdAt: "2026-10-31T23:59:59.000Z" }),
      design({ createdAt: "2026-11-01T00:00:00.000Z" }),
      design({ createdAt: "2026-11-29T18:00:00.000Z" }),
      design({ userId: BEN, createdAt: "2026-11-15T18:00:00.000Z" }),
    ]);
    source = memorySource(state);

    expect(await designsThisMonth(ANNA, { source, now: () => new Date("2026-11-30T12:00:00Z") })).toBe(2);
    expect(await designsThisMonth(ANNA, { source, now: () => new Date("2026-12-01T00:00:00Z") })).toBe(0);
  });
});

describe("profiles", () => {
  it("gives a user without a profile row the defaults", async () => {
    expect(await getProfile(ANNA, { source })).toMatchObject({ displayName: null, market: "GB" });
  });

  it("saves a trimmed name and the market for the user", async () => {
    expect(await updateProfile(ANNA, { displayName: "  Anna Lind  ", market: "DE" }, { source })).toBe("ok");

    expect(await getProfile(ANNA, { source })).toMatchObject({ displayName: "Anna Lind", market: "DE" });
    expect(await getProfile(BEN, { source })).toMatchObject({ displayName: null, market: "GB" });
  });

  it("stores an empty name as no name", async () => {
    await updateProfile(ANNA, { displayName: "   ", market: "GB" }, { source });

    expect((await getProfile(ANNA, { source })).displayName).toBeNull();
  });

  it("refuses a name that is too long and a market the site does not have", async () => {
    expect(await updateProfile(ANNA, { displayName: "x".repeat(81), market: "GB" }, { source })).toBe("name-too-long");
    expect(await updateProfile(ANNA, { displayName: "Anna", market: "FR" }, { source })).toBe("bad-market");
    expect(state.profiles.size).toBe(0);
  });

  it("reports when the profile cannot be written", async () => {
    const failing: AccountSource = {
      ...source,
      saveProfile: async () => {
        throw new Error("down");
      },
    };

    expect(await updateProfile(ANNA, { displayName: "Anna", market: "GB" }, { source: failing })).toBe("failed");
  });
});

describe("openDesignPicture", () => {
  const annas = design({ id: "00000000-0000-4000-8000-00000000000a" });
  const bens = design({ id: "00000000-0000-4000-8000-0000000000b1", userId: BEN });

  beforeEach(() => {
    state = stateWith([annas, bens]);
    source = memorySource(state);
  });

  it("opens the render and the photo of a user's own design", async () => {
    const render = await openDesignPicture(ANNA, annas.id, "render", "shown", { source, billing: null });
    const photo = await openDesignPicture(ANNA, annas.id, "photo", "shown", { source, billing: null });

    expect(render?.headers.get("content-type")).toBe("image/jpeg");
    expect(photo).not.toBeNull();
  });

  it("does not open a picture of another user's design", async () => {
    const spy = vi.spyOn(source, "openPicture");

    expect(await openDesignPicture(ANNA, bens.id, "render", "shown", { source, billing: null })).toBeNull();
    expect(await openDesignPicture(ANNA, bens.id, "photo", "shown", { source, billing: null })).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("does not open a path outside the user's own folder, even if a row of theirs names it", async () => {
    state.designs.push(
      design({
        id: "00000000-0000-4000-8000-00000000000e",
        userId: ANNA,
        renderPath: bens.renderPath,
        photoPath: `${ANNA}/../${BEN}/x/photo.jpg`,
      }),
    );
    const spy = vi.spyOn(source, "openPicture");

    expect(await openDesignPicture(ANNA, "00000000-0000-4000-8000-00000000000e", "render", "shown", { source, billing: null })).toBeNull();
    expect(await openDesignPicture(ANNA, "00000000-0000-4000-8000-00000000000e", "photo", "shown", { source, billing: null })).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("has nothing to open for a design whose pictures were not kept", async () => {
    state.designs.push(
      design({ id: "00000000-0000-4000-8000-00000000000f", stored: false, photoPath: null, renderPath: null }),
    );

    expect(await openDesignPicture(ANNA, "00000000-0000-4000-8000-00000000000f", "render", "shown", { source, billing: null })).toBeNull();
  });
});


describe("openDesignPicture with payments on", () => {
  const PROJECT = "11111111-0000-4000-8000-000000000001";
  let billingState: BillingState;
  let billing: BillingSource;

  async function big(): Promise<Blob> {
    const bytes = await sharp({ create: { width: 2048, height: 1536, channels: 3, background: "#c8b4a0" } })
      .jpeg()
      .toBuffer();
    return new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
  }

  async function widthOf(response: Response | null): Promise<number | undefined> {
    expect(response).not.toBeNull();
    return (await sharp(new Uint8Array(await response!.arrayBuffer())).metadata()).width;
  }

  async function withPicture(patch: Parameters<typeof design>[0]) {
    const made = design({ id: "00000000-0000-4000-8000-0000000000c1", ...patch });
    state = stateWith([made]);
    state.pictures.set(made.renderPath!, await big());
    source = memorySource(state);
    return made;
  }

  beforeEach(() => {
    billingState = emptyBillingState();
    billing = memoryBillingSource(billingState);
  });

  async function activeProject(status: "active" | "revoked" = "active") {
    billingState.projects.push({
      id: PROJECT,
      userId: ANNA,
      orderId: "o1",
      packageCode: "smart",
      name: "Smart Shopping",
      designsTotal: 3,
      designsUsed: 1,
      roomsTotal: 1,
      budgetBreakdown: true,
      homeList: false,
      status,
      createdAt: "2026-12-17T00:00:00.000Z",
      rooms: [],
    });
  }

  it("serves a free preview at 1024 px as a JPEG, and not at full size", async () => {
    const made = await withPicture({ preview: true });
    const shown = await openDesignPicture(ANNA, made.id, "render", "shown", { source, billing });
    expect(shown?.headers.get("content-type")).toBe("image/jpeg");
    expect(await widthOf(shown)).toBe(1024);
    expect(await openDesignPicture(ANNA, made.id, "render", "full", { source, billing })).toBeNull();
  });

  it("serves a design of an active project at full size, and a preview once it is revoked", async () => {
    await activeProject("active");
    const made = await withPicture({ preview: true, projectId: PROJECT, room: "Room 1" });
    billingState.designs.set(made.id, { userId: ANNA, projectId: PROJECT, room: "Room 1", preview: true });
    expect(await widthOf(await openDesignPicture(ANNA, made.id, "render", "full", { source, billing }))).toBe(2048);
    expect(await widthOf(await openDesignPicture(ANNA, made.id, "render", "shown", { source, billing }))).toBe(2048);

    billingState.projects[0].status = "revoked";
    expect(await widthOf(await openDesignPicture(ANNA, made.id, "render", "shown", { source, billing }))).toBe(1024);
    expect(await openDesignPicture(ANNA, made.id, "render", "full", { source, billing })).toBeNull();
  });

  it("serves a design made before payments at full size, with its stored bytes", async () => {
    const made = await withPicture({ preview: false });
    const stored = new Uint8Array(await state.pictures.get(made.renderPath!)!.arrayBuffer());
    const served = await openDesignPicture(ANNA, made.id, "render", "full", { source, billing: null });
    expect(new Uint8Array(await served!.arrayBuffer())).toEqual(stored);
  });

  it("always serves the customer's own photo as it was uploaded", async () => {
    const made = await withPicture({ preview: true });
    state.pictures.set(made.photoPath!, await big());
    expect(await widthOf(await openDesignPicture(ANNA, made.id, "photo", "shown", { source, billing }))).toBe(2048);
  });
});
