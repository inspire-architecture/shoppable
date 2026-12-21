// @vitest-environment node
import { describe, expect, it } from "vitest";
import { GET } from "./route";

function ask(query: string, country?: string) {
  const headers = new Headers();
  if (country !== undefined) headers.set("x-vercel-ip-country", country);
  return GET(new Request(`https://roomlinq.com/api/region${query}`, { headers }));
}

describe("GET /api/region", () => {
  it("answers the visitor's country and the market it starts in", async () => {
    const response = await ask("?locale=en", "DE");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ country: "DE", market: "DE", served: true });
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("says when the shops do not deliver to the visitor's country", async () => {
    expect(await (await ask("?locale=de", "BG")).json()).toEqual({ country: "BG", market: "DE", served: false });
  });

  it("falls back to English and an unknown country", async () => {
    expect(await (await ask("?locale=xx")).json()).toEqual({ country: null, market: "GB", served: null });
  });
});
