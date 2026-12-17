import { describe, expect, it } from "vitest";
import { mediaSrc, parseMediaUrl } from "./media";

describe("parseMediaUrl", () => {
  it("accepts https URLs on a subdomain of fal.media", () => {
    for (const url of [
      "https://v3.fal.media/files/b/room.jpg",
      "https://v3b.fal.media/files/b/tiger/abc_def.jpeg?x=1",
      "https://a.b.fal.media/x.png",
      "HTTPS://V3.FAL.MEDIA/files/room.jpg",
    ]) {
      expect(parseMediaUrl(url)?.hostname.endsWith(".fal.media"), url).toBe(true);
    }
  });

  it("rejects hosts that only look like fal.media", () => {
    for (const url of [
      "https://fal.media.evil.com/room.jpg",
      "https://evilfal.media/room.jpg",
      "https://v3.fal.media.evil.com/room.jpg",
      "https://v3-fal.media/room.jpg",
      "https://fal.media/room.jpg",
      "https://.fal.media/room.jpg",
      "https://v3.fal.media./room.jpg",
      "https://v3.fal.mediax/room.jpg",
      "https://example.com/v3.fal.media/room.jpg",
      "https://example.com/?u=https://v3.fal.media/room.jpg",
      "https://example.com#.fal.media",
      "https://example.com\\@v3.fal.media/room.jpg",
    ]) {
      expect(parseMediaUrl(url), url).toBeNull();
    }
  });

  it("rejects credentials in the URL", () => {
    expect(parseMediaUrl("https://user:pass@v3.fal.media/room.jpg")).toBeNull();
    expect(parseMediaUrl("https://user@v3.fal.media/room.jpg")).toBeNull();
    expect(parseMediaUrl("https://v3.fal.media@evil.com/room.jpg")).toBeNull();
  });

  it("rejects anything that is not https on the default port", () => {
    for (const url of [
      "http://v3.fal.media/room.jpg",
      "ftp://v3.fal.media/room.jpg",
      "//v3.fal.media/room.jpg",
      "v3.fal.media/room.jpg",
      "https://v3.fal.media:8443/room.jpg",
      "data:image/png;base64,AAAA",
      "javascript:alert(1)",
      "file:///etc/passwd",
      "/api/media?url=https://v3.fal.media/room.jpg",
      "",
      "not a url",
    ]) {
      expect(parseMediaUrl(url), url).toBeNull();
    }
  });
});

describe("mediaSrc", () => {
  it("gives the same-origin proxy address of an allowed picture", () => {
    expect(mediaSrc("https://v3.fal.media/files/b/room one.jpg?a=1&b=2")).toBe(
      `/api/media?url=${encodeURIComponent("https://v3.fal.media/files/b/room%20one.jpg?a=1&b=2")}`,
    );
  });

  it("gives null for a picture on any other host, so it is never loaded", () => {
    expect(mediaSrc("https://files.example/render.jpg")).toBeNull();
    expect(mediaSrc("https://fal.media.evil.com/render.jpg")).toBeNull();
  });
});

describe("mediaSrc for pictures served by this site", () => {
  it("passes a design picture path and a JPEG data URL through unchanged", () => {
    expect(mediaSrc("/api/designs/x/picture?kind=render")).toBe("/api/designs/x/picture?kind=render");
    expect(mediaSrc("data:image/jpeg;base64,AAAA")).toBe("data:image/jpeg;base64,AAAA");
  });

  it("does not pass other paths or data URLs", () => {
    expect(mediaSrc("/api/other")).toBeNull();
    expect(mediaSrc("data:text/html;base64,AAAA")).toBeNull();
    expect(mediaSrc("//evil.example/api/designs/x")).toBeNull();
  });
});

