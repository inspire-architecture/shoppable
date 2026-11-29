// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const PICTURE = "https://v3.fal.media/files/b/render.jpg";
const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

function get(url: string | null): Request {
  const address = new URL("http://localhost/api/media");
  if (url !== null) {
    address.searchParams.set("url", url);
  }
  return new Request(address);
}

function upstream(init: { status?: number; type?: string | null; body?: Uint8Array; headers?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers);
  if (init.type !== null) {
    headers.set("content-type", init.type ?? "image/jpeg");
  }
  const body = init.status === 302 ? null : new Blob([new Uint8Array(init.body ?? bytes)]);
  return new Response(body, {
    status: init.status ?? 200,
    headers,
  });
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => upstream());
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/media", () => {
  it("refuses with 400, without fetching, when there is no url", async () => {
    const response = await GET(get(null));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses with 400, without fetching, every URL that is not https on a fal.media subdomain", async () => {
    for (const url of [
      "http://v3.fal.media/render.jpg",
      "https://fal.media.evil.com/render.jpg",
      "https://evilfal.media/render.jpg",
      "https://fal.media/render.jpg",
      "https://user:pass@v3.fal.media/render.jpg",
      "https://v3.fal.media@evil.com/render.jpg",
      "https://v3.fal.media:8443/render.jpg",
      "https://169.254.169.254/latest/meta-data",
      "https://localhost/render.jpg",
      "file:///etc/passwd",
      "data:image/png;base64,AAAA",
      "//v3.fal.media/render.jpg",
      "",
    ]) {
      const response = await GET(get(url));
      expect(response.status, url).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches an allowed picture once, without following redirects and without cookies or credentials", async () => {
    await GET(get(PICTURE));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [target, init] = fetchMock.mock.calls[0];
    expect(String(target)).toBe(PICTURE);
    expect(init?.redirect).toBe("manual");
    expect(init?.credentials).toBe("omit");
    expect(new Headers(init?.headers).has("cookie")).toBe(false);
    expect(new Headers(init?.headers).has("authorization")).toBe(false);
  });

  it("does not pass the visitor's headers on to the image host", async () => {
    const request = new Request(`http://localhost/api/media?url=${encodeURIComponent(PICTURE)}`, {
      headers: { cookie: "session=1", authorization: "Bearer x", "x-access-code": "secret-code" },
    });
    await GET(request);

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.has("cookie")).toBe(false);
    expect(headers.has("authorization")).toBe(false);
    expect(headers.has("x-access-code")).toBe(false);
  });

  it("returns the picture's bytes with its image type and a private cache header", async () => {
    const response = await GET(get(PICTURE));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toMatch(/^private, max-age=\d+/);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });

  it("drops parameters from the upstream content type", async () => {
    fetchMock.mockResolvedValueOnce(upstream({ type: "IMAGE/PNG; charset=binary" }));

    const response = await GET(get(PICTURE));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
  });

  it("does not follow a redirect: it answers 502 and makes no second request", async () => {
    fetchMock.mockResolvedValueOnce(
      upstream({ status: 302, headers: { location: "https://evil.example/secret" } }),
    );

    const response = await GET(get(PICTURE));

    expect(response.status).toBe(502);
    expect(response.headers.get("location")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuses with 502 what is not a raster image", async () => {
    for (const type of ["text/html", "application/json", "image/svg+xml", "application/octet-stream", null]) {
      fetchMock.mockResolvedValueOnce(upstream({ type }));
      const response = await GET(get(PICTURE));
      expect(response.status, String(type)).toBe(502);
      expect(response.headers.get("content-type"), String(type)).toMatch(/^application\/json/);
    }
  });

  it("answers 404 when the image host has no such picture", async () => {
    fetchMock.mockResolvedValueOnce(upstream({ status: 404, type: "text/plain" }));

    expect((await GET(get(PICTURE))).status).toBe(404);
  });

  it("answers 502 when the image host fails or cannot be reached", async () => {
    fetchMock.mockResolvedValueOnce(upstream({ status: 500 }));
    expect((await GET(get(PICTURE))).status).toBe(502);

    fetchMock.mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.0.0.1:443"));
    const response = await GET(get(PICTURE));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("ECONNREFUSED");
  });

  it("refuses with 502 a picture that says it is larger than the limit", async () => {
    fetchMock.mockResolvedValueOnce(
      upstream({ headers: { "content-length": String(40 * 1024 * 1024) } }),
    );

    expect((await GET(get(PICTURE))).status).toBe(502);
  });
});
