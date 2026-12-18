// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { supabaseSource } from "./supabase-source";
import { ANNA, BEN, design, jpeg } from "./test-helpers";

type Call = {
  table: string;
  op: string;
  payload?: unknown;
  columns?: string;
  filters: [string, string, unknown][];
  order?: [string, unknown];
  limit?: number;
  options?: unknown;
};
type Result = { data?: unknown; error?: { message: string } | null; count?: number | null };

/**
 * A stand-in for the Supabase client that records every query (table,
 * operation, filters) and answers with what the test queued for that table.
 */
function fakeClient() {
  const calls: Call[] = [];
  const answers = new Map<string, Result[]>();
  type Failure = { message: string } | null;
  type Listed = { name: string; id: string | null }[];
  const storage = {
    upload: vi.fn<(...args: unknown[]) => Promise<{ data: unknown; error: Failure }>>(async () => ({
      data: {},
      error: null,
    })),
    createSignedUrl: vi.fn<
      (...args: unknown[]) => Promise<{ data: { signedUrl: string } | null; error: Failure }>
    >(async () => ({
      data: { signedUrl: "https://abcdefgh.supabase.co/storage/v1/object/sign/designs/x?token=t" },
      error: null,
    })),
    remove: vi.fn<(...args: unknown[]) => Promise<{ data: unknown; error: Failure }>>(async () => ({
      data: [],
      error: null,
    })),
    list: vi.fn<(...args: unknown[]) => Promise<{ data: Listed; error: Failure }>>(async () => ({
      data: [],
      error: null,
    })),
  };
  const deleteUser = vi.fn<(...args: unknown[]) => Promise<{ data: unknown; error: Failure }>>(
    async () => ({ data: {}, error: null }),
  );
  const buckets: string[] = [];

  function builder(table: string) {
    const call: Call = { table, op: "select", filters: [] };
    calls.push(call);
    const chain = {
      select(columns?: string, options?: unknown) {
        if (call.op === "select") {
          call.options = options;
        }
        call.columns = columns;
        return chain;
      },
      insert(payload: unknown) {
        call.op = "insert";
        call.payload = payload;
        return chain;
      },
      upsert(payload: unknown, options?: unknown) {
        call.op = "upsert";
        call.payload = payload;
        call.options = options;
        return chain;
      },
      delete() {
        call.op = "delete";
        return chain;
      },
      eq(column: string, value: unknown) {
        call.filters.push(["eq", column, value]);
        return chain;
      },
      lt(column: string, value: unknown) {
        call.filters.push(["lt", column, value]);
        return chain;
      },
      gte(column: string, value: unknown) {
        call.filters.push(["gte", column, value]);
        return chain;
      },
      order(column: string, options: unknown) {
        call.order = [column, options];
        return chain;
      },
      limit(count: number) {
        call.limit = count;
        return chain;
      },
      maybeSingle() {
        return chain;
      },
      then(resolve: (result: Result) => unknown, reject?: (reason: unknown) => unknown) {
        const result = answers.get(table)?.shift() ?? { data: null, error: null };
        return Promise.resolve({ data: null, error: null, count: null, ...result }).then(resolve, reject);
      },
    };
    return chain;
  }

  const client = {
    from: (table: string) => builder(table),
    storage: {
      from: (bucket: string) => {
        buckets.push(bucket);
        return storage;
      },
    },
    auth: { admin: { deleteUser } },
  } as unknown as SupabaseClient;

  return {
    client,
    calls,
    storage,
    deleteUser,
    buckets,
    answer(table: string, result: Result) {
      answers.set(table, [...(answers.get(table) ?? []), result]);
    },
  };
}

const row = {
  id: "00000000-0000-4000-8000-00000000000a",
  user_id: ANNA,
  tool_slug: "interior-design",
  settings: { market: "GB", roomType: "Living room", style: "japandi", budget: { max: 2000 }, requirements: "" },
  title: "Living room, Japandi",
  photo_path: `${ANNA}/00000000-0000-4000-8000-00000000000a/photo.jpg`,
  render_path: `${ANNA}/00000000-0000-4000-8000-00000000000a/render.jpg`,
  stored: true,
  total: 896,
  currency: "GBP",
  created_at: "2026-11-20T10:00:00+00:00",
};

let user: ReturnType<typeof fakeClient>;
let service: ReturnType<typeof fakeClient>;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  user = fakeClient();
  service = fakeClient();
  fetchMock.mockReset().mockResolvedValue(new Response(jpeg(), { headers: { "content-type": "image/jpeg" } }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("supabaseSource: rows are read and written as the user, and only the user's", () => {
  it("reads a design by its id and the user's id, with its items in order", async () => {
    user.answer("designs", {
      data: {
        ...row,
        design_items: [
          { position: 1, product_id: "b", name: "Table", category: "table", price: 213, quantity: 1, currency: "GBP", illustrative: true, retailer: null, url: null },
          { position: 0, product_id: "a", name: "Sofa", category: "sofa", price: 683, quantity: 1, currency: "GBP", illustrative: true, retailer: null, url: null },
        ],
      },
    });

    const found = await supabaseSource(user.client, service.client).getDesign(ANNA, row.id);

    expect(user.calls[0].table).toBe("designs");
    expect(user.calls[0].filters).toEqual([
      ["eq", "id", row.id],
      ["eq", "user_id", ANNA],
    ]);
    expect(found).toMatchObject({
      id: row.id,
      userId: ANNA,
      toolSlug: "interior-design",
      title: "Living room, Japandi",
      stored: true,
      total: 896,
      currency: "GBP",
      createdAt: "2026-11-20T10:00:00.000Z",
    });
    expect(found?.items.map((item) => item.name)).toEqual(["Sofa", "Table"]);
    expect(found?.settings?.roomType).toBe("Living room");
    expect(found).toMatchObject({ projectId: null, room: null, preview: false });
    expect(service.calls).toHaveLength(0);
  });

  it("reads a design's project, room and preview flag", async () => {
    user.answer("designs", { data: { ...row, project_id: "p1", room: "Hall", preview: true, design_items: [] } });
    const found = await supabaseSource(user.client, service.client).getDesign(ANNA, row.id);
    expect(found).toMatchObject({ projectId: "p1", room: "Hall", preview: true });
    expect(user.calls[0].columns).toContain("project_id, room, preview");
  });

  it("is null when the database returns no row, as it does for another user's design", async () => {
    user.answer("designs", { data: null });

    expect(await supabaseSource(user.client, service.client).getDesign(BEN, row.id)).toBeNull();
    expect(user.calls[0].filters).toContainEqual(["eq", "user_id", BEN]);
  });

  it("is null, not an exception, when the database reports an error", async () => {
    user.answer("designs", { data: null, error: { message: "invalid input syntax for type uuid" } });

    expect(await supabaseSource(user.client, service.client).getDesign(ANNA, row.id)).toBeNull();
  });

  it("lists a user's designs of one project oldest first, by the user's id", async () => {
    user.answer("designs", { data: [row] });

    const rows = await supabaseSource(user.client, service.client).listProjectDesigns(
      ANNA,
      "33333333-3333-4333-8333-333333333333",
    );

    expect(rows).toHaveLength(1);
    expect(user.calls[0]).toMatchObject({
      table: "designs",
      op: "select",
      filters: [
        ["eq", "user_id", ANNA],
        ["eq", "project_id", "33333333-3333-4333-8333-333333333333"],
      ],
      order: ["created_at", { ascending: true }],
    });
  });

  it("lists a user's designs newest first, before a cursor, by the user's id", async () => {
    user.answer("designs", { data: [row] });

    const rows = await supabaseSource(user.client, service.client).listDesigns(ANNA, {
      limit: 13,
      before: "2026-11-25T00:00:00.000Z",
    });

    expect(rows).toHaveLength(1);
    expect(user.calls[0]).toMatchObject({
      table: "designs",
      op: "select",
      filters: [
        ["eq", "user_id", ANNA],
        ["lt", "created_at", "2026-11-25T00:00:00.000Z"],
      ],
      order: ["created_at", { ascending: false }],
      limit: 13,
    });
  });

  it("counts a user's designs since a date", async () => {
    user.answer("designs", { data: null, count: 2 });

    expect(await supabaseSource(user.client, service.client).countDesigns(ANNA, "2026-11-01T00:00:00.000Z")).toBe(2);
    expect(user.calls[0].filters).toEqual([
      ["eq", "user_id", ANNA],
      ["gte", "created_at", "2026-11-01T00:00:00.000Z"],
    ]);
    expect(user.calls[0].options).toEqual({ count: "exact", head: true });
  });

  it("inserts a design and its items with the service client, since customers may not write designs", async () => {
    const saved = design({ id: row.id, preview: true });
    const { items, ...rest } = saved;

    await supabaseSource(user.client, service.client).insertDesign(rest, items);

    expect(service.calls.map((call) => [call.table, call.op])).toEqual([
      ["designs", "insert"],
      ["design_items", "insert"],
    ]);
    expect(service.calls[0].payload).toMatchObject({
      id: row.id,
      user_id: ANNA,
      tool_slug: "interior-design",
      stored: true,
      preview: true,
    });
    expect(service.calls[1].payload).toEqual(
      items.map((item) => expect.objectContaining({ design_id: row.id, position: item.position, name: item.name })),
    );
    expect(user.calls).toHaveLength(0);
  });

  it("takes the design back out when its items cannot be written, and fails", async () => {
    service.answer("designs", { error: null });
    service.answer("design_items", { error: { message: "violates check constraint" } });
    const saved = design({ id: row.id });
    const { items, ...rest } = saved;

    await expect(supabaseSource(user.client, service.client).insertDesign(rest, items)).rejects.toThrow(
      "The design's items could not be saved",
    );
    expect(service.calls[2]).toMatchObject({
      table: "designs",
      op: "delete",
      filters: [
        ["eq", "id", row.id],
        ["eq", "user_id", ANNA],
      ],
    });
  });

  it("cannot insert a design without the service-role key", async () => {
    const { items, ...rest } = design({ id: row.id });
    await expect(supabaseSource(user.client, null).insertDesign(rest, items)).rejects.toThrow(
      /^The design could not be saved$/,
    );
  });

  it("fails without quoting the database when the design cannot be written", async () => {
    service.answer("designs", { error: { message: "new row violates row-level security policy for table designs" } });
    const { items, ...rest } = design({ id: row.id });

    await expect(supabaseSource(user.client, service.client).insertDesign(rest, items)).rejects.toThrow(
      /^The design could not be saved$/,
    );
  });

  it("deletes by the design's id and the user's id, and returns what was deleted", async () => {
    user.answer("designs", { data: row });

    const removed = await supabaseSource(user.client, service.client).deleteDesign(ANNA, row.id);

    expect(user.calls[0]).toMatchObject({
      table: "designs",
      op: "delete",
      filters: [
        ["eq", "id", row.id],
        ["eq", "user_id", ANNA],
      ],
    });
    expect(removed?.renderPath).toBe(row.render_path);
  });

  it("reads and writes the profile row whose id is the user's", async () => {
    user.answer("profiles", { data: { display_name: "Anna", market: "DE", created_at: "2026-11-01T09:00:00+00:00" } });
    const source = supabaseSource(user.client, service.client);

    expect(await source.getProfile(ANNA)).toEqual({
      displayName: "Anna",
      market: "DE",
      createdAt: "2026-11-01T09:00:00.000Z",
    });
    expect(user.calls[0].filters).toEqual([["eq", "id", ANNA]]);

    await source.saveProfile(ANNA, { displayName: "Anna Lind", market: "GB" });
    expect(user.calls[1]).toMatchObject({
      table: "profiles",
      op: "upsert",
      payload: { id: ANNA, display_name: "Anna Lind", market: "GB" },
      options: { onConflict: "id" },
    });
  });

  it("fails when the profile cannot be written", async () => {
    user.answer("profiles", { error: { message: "permission denied" } });

    await expect(
      supabaseSource(user.client, service.client).saveProfile(ANNA, { displayName: null, market: "GB" }),
    ).rejects.toThrow("The profile could not be saved");
  });
});

describe("supabaseSource: pictures", () => {
  const path = `${ANNA}/00000000-0000-4000-8000-00000000000a/render.jpg`;

  it("puts a picture into the private bucket with the service role, without overwriting", async () => {
    await supabaseSource(user.client, service.client).putPicture(path, jpeg());

    expect(service.buckets).toEqual(["designs"]);
    expect(service.storage.upload).toHaveBeenCalledWith(path, expect.any(Blob), {
      contentType: "image/jpeg",
      upsert: false,
    });
    expect(user.storage.upload).not.toHaveBeenCalled();
  });

  it("fails when the storage refuses, and when there is no service-role key", async () => {
    service.storage.upload.mockResolvedValueOnce({ data: {}, error: { message: "Payload too large" } });
    await expect(supabaseSource(user.client, service.client).putPicture(path, jpeg())).rejects.toThrow(
      /^The picture could not be stored$/,
    );

    await expect(supabaseSource(user.client, null).putPicture(path, jpeg())).rejects.toThrow(
      "The service-role key is not set",
    );
  });

  it("opens the user's own picture through a short-lived address signed by the service role", async () => {
    const response = await supabaseSource(user.client, service.client).openPicture(ANNA, path);

    expect(service.buckets).toEqual(["designs"]);
    expect(service.storage.createSignedUrl).toHaveBeenCalledWith(path, 60);
    expect(user.storage.createSignedUrl).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://abcdefgh.supabase.co/storage/v1/object/sign/designs/x?token=t",
      expect.objectContaining({ redirect: "error", cache: "no-store" }),
    );
    expect(response?.headers.get("content-type")).toBe("image/jpeg");
  });

  it("does not sign a path outside the user's own folder", async () => {
    expect(await supabaseSource(user.client, service.client).openPicture(ANNA, `${BEN}/x/render.jpg`)).toBeNull();
    expect(await supabaseSource(user.client, service.client).openPicture(ANNA, `${ANNA}/../${BEN}/render.jpg`)).toBeNull();
    expect(service.storage.createSignedUrl).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is null when the storage will not sign the path", async () => {
    service.storage.createSignedUrl.mockResolvedValueOnce({ data: null, error: { message: "Object not found" } });
    expect(await supabaseSource(user.client, service.client).openPicture(ANNA, path)).toBeNull();
    expect(await supabaseSource(user.client, null).openPicture(ANNA, path)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is null when the signed address does not return the picture", async () => {
    fetchMock.mockResolvedValueOnce(new Response("gone", { status: 404 }));
    expect(await supabaseSource(user.client, service.client).openPicture(ANNA, path)).toBeNull();

    fetchMock.mockRejectedValueOnce(new Error("network"));
    expect(await supabaseSource(user.client, service.client).openPicture(ANNA, path)).toBeNull();
  });

  it("removes pictures with the service role", async () => {
    await supabaseSource(user.client, service.client).removePictures([path]);
    expect(service.storage.remove).toHaveBeenCalledWith([path]);

    service.storage.remove.mockClear();
    await supabaseSource(user.client, service.client).removePictures([]);
    expect(service.storage.remove).not.toHaveBeenCalled();
  });

  it("removes everything under the user's own folder, and only there", async () => {
    service.storage.list
      .mockResolvedValueOnce({ data: [{ name: "design-1", id: null }, { name: "design-2", id: null }], error: null })
      .mockResolvedValueOnce({ data: [{ name: "photo.jpg", id: "1" }, { name: "render.jpg", id: "2" }], error: null })
      .mockResolvedValueOnce({ data: [{ name: "render.png", id: "3" }], error: null });

    await supabaseSource(user.client, service.client).removeAllPictures(ANNA);

    expect(service.storage.list.mock.calls.map(([folder]) => folder)).toEqual([
      ANNA,
      `${ANNA}/design-1`,
      `${ANNA}/design-2`,
    ]);
    expect(service.storage.remove).toHaveBeenCalledWith([
      `${ANNA}/design-1/photo.jpg`,
      `${ANNA}/design-1/render.jpg`,
      `${ANNA}/design-2/render.png`,
    ]);
  });

  it("fails when the folder cannot be listed or emptied", async () => {
    service.storage.list.mockResolvedValueOnce({ data: [], error: { message: "down" } });

    await expect(supabaseSource(user.client, service.client).removeAllPictures(ANNA)).rejects.toThrow(
      "The pictures could not be removed",
    );
  });
});

describe("supabaseSource.deleteUser", () => {
  it("deletes the user through the auth admin API of the service role", async () => {
    expect(await supabaseSource(user.client, service.client).deleteUser(ANNA)).toBe(true);
    expect(service.deleteUser).toHaveBeenCalledWith(ANNA);
    expect(user.deleteUser).not.toHaveBeenCalled();
  });

  it("is false when the auth service refuses or the service-role key is missing", async () => {
    service.deleteUser.mockResolvedValueOnce({ data: {}, error: { message: "not allowed" } });
    expect(await supabaseSource(user.client, service.client).deleteUser(ANNA)).toBe(false);

    expect(await supabaseSource(user.client, null).deleteUser(ANNA)).toBe(false);
  });
});
