// @vitest-environment node
import { describe, expect, it } from "vitest";
import { FeedFetchError, fetchFeed } from "./fetch-feed";

const SECRET_URL = "https://feeds.example/p?apikey=SECRET";

function fakeFetch(responses: Record<string, Response>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const r = responses[url];
    if (!r) throw new TypeError(`fetch failed for ${url}`);
    return r;
  }) as typeof fetch;
}

const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });

async function text(body: AsyncIterable<Uint8Array>): Promise<string> {
  const parts: Uint8Array[] = [];
  for await (const c of body) parts.push(c);
  return Buffer.concat(parts).toString("utf8");
}

async function caught(p: Promise<unknown>): Promise<FeedFetchError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof FeedFetchError) return e;
    throw e;
  }
  throw new Error("expected an error");
}

describe("fetchFeed", () => {
  it("follows two redirects and reports the hosts", async () => {
    const f = fakeFetch({
      [SECRET_URL]: redirect("https://cdn.example/a?token=X"),
      "https://cdn.example/a?token=X": redirect("/b"),
      "https://cdn.example/b": new Response("a,b\n1,2\n"),
    });
    const { body, hosts } = await fetchFeed(SECRET_URL, f);
    expect(await text(body)).toBe("a,b\n1,2\n");
    expect(hosts).toEqual(["feeds.example", "cdn.example", "cdn.example"]);
  });

  it("refuses an http redirect", async () => {
    const e = await caught(fetchFeed(SECRET_URL, fakeFetch({ [SECRET_URL]: redirect("http://cdn.example/a") })));
    expect(e.status).toBe(302);
    expect(e.host).toBe("cdn.example");
  });

  it("refuses a fourth redirect", async () => {
    const f = fakeFetch({
      [SECRET_URL]: redirect("https://a.example/1"),
      "https://a.example/1": redirect("https://a.example/2"),
      "https://a.example/2": redirect("https://a.example/3"),
      "https://a.example/3": redirect("https://a.example/4"),
    });
    expect((await caught(fetchFeed(SECRET_URL, f))).message).toMatch(/too many redirects/);
  });

  it("refuses a URL that is not https", async () => {
    expect((await caught(fetchFeed("http://feeds.example/p?apikey=SECRET", fakeFetch({})))).message).toMatch(/https/);
  });

  it("never puts the URL or its key in an error", async () => {
    for (const f of [fakeFetch({ [SECRET_URL]: new Response("no", { status: 403 }) }), fakeFetch({})]) {
      const e = await caught(fetchFeed(SECRET_URL, f));
      for (const shown of [String(e), e.message, JSON.stringify(e), String(e.stack), JSON.stringify(Object.entries(e))]) {
        expect(shown).not.toContain("SECRET");
        expect(shown).not.toContain("apikey");
        expect(shown).not.toContain("/p");
      }
      expect(e.host).toBe("feeds.example");
    }
  });
});
