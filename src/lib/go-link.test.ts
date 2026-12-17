import { describe, expect, it } from "vitest";
import { exampleLinkId, goPath, itemLinkId, parseLinkId, safeOutboundUrl } from "./go-link";

const ITEM = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

describe("link ids", () => {
  it("reads the id of a saved design's item", () => {
    expect(parseLinkId(ITEM)).toEqual({ kind: "item", itemId: ITEM });
    expect(itemLinkId(ITEM)).toBe(ITEM);
    expect(goPath(ITEM)).toBe(`/go/${ITEM}`);
  });

  it("reads the id of an example design's item", () => {
    const id = exampleLinkId("compact-living-room", 3);
    expect(id).toBe("example.compact-living-room.3");
    expect(parseLinkId(id)).toEqual({ kind: "example", slug: "compact-living-room", index: 3 });
  });

  it("reads nothing else: no address, no path, no script", () => {
    for (const raw of [
      "",
      "1",
      "https://evil.example",
      "https:%2F%2Fevil.example",
      "//evil.example",
      "../admin",
      "example.Compact.1",
      "example.compact-living-room.-1",
      "example.compact-living-room.1.2",
      "example..1",
      `${ITEM}x`,
      ITEM.toUpperCase(),
      "x".repeat(500),
    ]) {
      expect(parseLinkId(raw), raw).toBeNull();
    }
    expect(itemLinkId("")).toBeNull();
    expect(itemLinkId("not-an-id")).toBeNull();
  });
});

describe("safeOutboundUrl", () => {
  it("accepts an https address and returns it as the browser reads it", () => {
    expect(safeOutboundUrl("https://shop.example/oak-table?ref=abc")).toBe("https://shop.example/oak-table?ref=abc");
    expect(safeOutboundUrl("HTTPS://Shop.Example")).toBe("https://shop.example/");
  });

  it("refuses everything else", () => {
    for (const raw of [
      null,
      undefined,
      "",
      "http://shop.example/",
      "javascript:alert(1)",
      "data:text/html,hi",
      "//shop.example/",
      "/en/account",
      "shop.example",
      "https://user:pass@shop.example/",
      `https://shop.example/${"x".repeat(2100)}`,
    ]) {
      expect(safeOutboundUrl(raw), String(raw)).toBeNull();
    }
  });
});
