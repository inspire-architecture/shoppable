// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { emptyBillingState, memoryBillingSource } from "@/billing/memory-source";
import { getAccountSource } from "@/designs/current-source";
import { type MemoryState, memorySource } from "@/designs/memory-source";
import { ANNA, BEN, design, stateWith } from "@/designs/test-helpers";
import { GET } from "./route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/designs/current-source", () => ({ getAccountSource: vi.fn() }));
// Payments are off unless a test says otherwise.
vi.mock("@/billing/current-source", () => ({
  getBillingSource: vi.fn(async () => null),
  getBillingRecords: vi.fn(async () => null),
}));

const annas = design({ id: "00000000-0000-4000-8000-00000000000a" });
const bens = design({ id: "00000000-0000-4000-8000-0000000000b1", userId: BEN });
const unstored = design({
  id: "00000000-0000-4000-8000-00000000000f",
  stored: false,
  photoPath: null,
  renderPath: null,
});

let state: MemoryState;

function signIn(userId: string | null) {
  vi.mocked(getSession).mockResolvedValue(
    userId === null ? null : { userId, email: "someone@example.com", emailConfirmed: true, name: null },
  );
}

function get(id: string, query = "?kind=render") {
  return GET(new Request(`https://roomlinq.com/api/designs/${id}/picture${query}`), {
    params: Promise.resolve({ id }),
  });
}

beforeEach(() => {
  state = stateWith([annas, bens, unstored]);
  vi.mocked(getAccountSource).mockReset().mockResolvedValue(memorySource(state));
  vi.mocked(getSession).mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/designs/[id]/picture", () => {
  it("shows the owner the render, and the room photo, of their own design", async () => {
    signIn(ANNA);

    const render = await get(annas.id);
    expect(render.status).toBe(200);
    expect(render.headers.get("content-type")).toBe("image/jpeg");
    expect((await render.arrayBuffer()).byteLength).toBe(8);

    const photo = await get(annas.id, "?kind=photo");
    expect(photo.status).toBe(200);
  });

  it("keeps the picture private to the browser and inert", async () => {
    signIn(ANNA);

    const response = await get(annas.id);

    expect(response.headers.get("cache-control")).toBe("private, max-age=3600");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(response.headers.get("content-disposition")).toBe("inline");
  });

  it("has the browser check a render again while payments are on, since paying changes its size", async () => {
    const billing = memoryBillingSource(emptyBillingState());
    vi.mocked(getBillingSource).mockImplementation(async () => billing);
    signIn(ANNA);

    const response = await get(annas.id);
    vi.mocked(getBillingSource).mockImplementation(async () => null);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
  });

  it("answers 404 when one user asks for another user's picture", async () => {
    signIn(ANNA);
    const theirs = await get(bens.id);
    expect(theirs.status).toBe(404);

    signIn(BEN);
    const hers = await get(annas.id, "?kind=photo");
    expect(hers.status).toBe(404);
  });

  it("answers a signed-out visitor, a missing design and a foreign design alike", async () => {
    signIn(null);
    const signedOut = await get(annas.id);

    signIn(ANNA);
    const foreign = await get(bens.id);
    const missing = await get("00000000-0000-4000-8000-0000000000ff");
    const nonsense = await get("../../etc/passwd");

    const bodies = [];
    for (const response of [signedOut, foreign, missing, nonsense]) {
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      bodies.push(await response.text());
    }
    expect(new Set(bodies).size).toBe(1);
  });

  it("does not read the database or the bucket for a signed-out visitor", async () => {
    signIn(null);

    await get(annas.id);

    expect(getAccountSource).not.toHaveBeenCalled();
  });

  it("answers 404 for a design whose pictures could not be kept", async () => {
    signIn(ANNA);

    const response = await get(unstored.id);

    expect(response.status).toBe(404);
  });

  it("answers 404 for a kind of picture it does not know, and takes the render by default", async () => {
    signIn(ANNA);

    expect((await get(annas.id, "?kind=thumbnail")).status).toBe(404);
    expect((await get(annas.id, "")).status).toBe(200);
  });

  it("does not pass on anything that is not a raster picture", async () => {
    signIn(ANNA);
    state.pictures.set(annas.renderPath!, new Blob(["<svg onload=alert(1)>"], { type: "image/svg+xml" }));

    const response = await get(annas.id);

    expect(response.status).toBe(404);
  });

  it("answers 404 when the bucket no longer has the picture", async () => {
    signIn(ANNA);
    state.pictures.clear();

    expect((await get(annas.id)).status).toBe(404);
  });

  it("answers 404, not an error page, while accounts are not configured", async () => {
    signIn(ANNA);
    vi.mocked(getAccountSource).mockResolvedValue(null);
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect((await get(annas.id)).status).toBe(404);
  });

  it("serves the full size with size=full and offers it as a download", async () => {
    signIn(ANNA);
    const full = await get(annas.id, "?kind=render&size=full&download=1");
    expect(full.status).toBe(200);
    expect(full.headers.get("content-disposition")).toBe(`attachment; filename="design-${annas.id}.jpg"`);
    expect((await get(annas.id, "?kind=render")).headers.get("content-disposition")).toBe("inline");
  });

  it("answers 404 to size=full for a free preview", async () => {
    signIn(ANNA);
    const preview = design({ id: "00000000-0000-4000-8000-0000000000a9", preview: true });
    state.designs.push(preview);
    const response = await get(preview.id, "?kind=render&size=full");
    expect(response.status).toBe(404);
  });
});
