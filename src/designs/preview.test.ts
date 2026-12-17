// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { Project } from "@/billing/source";
import { design } from "./test-helpers";
import { designShownFull, PREVIEW_LONG_SIDE, resizeToPreview } from "./preview";

async function picture(width: number, height: number): Promise<Uint8Array> {
  return new Uint8Array(
    await sharp({ create: { width, height, channels: 3, background: { r: 200, g: 180, b: 160 } } })
      .png()
      .toBuffer(),
  );
}

describe("resizeToPreview", () => {
  it("shrinks the long side to 1024 px as a JPEG", async () => {
    const out = await resizeToPreview(await picture(2048, 1536));
    const meta = await sharp(out).metadata();
    expect(PREVIEW_LONG_SIDE).toBe(1024);
    expect([meta.width, meta.height, meta.format]).toEqual([1024, 768, "jpeg"]);
  });

  it("never enlarges a small picture", async () => {
    const meta = await sharp(await resizeToPreview(await picture(800, 600))).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([800, 600, "jpeg"]);
  });

  it("shrinks a portrait picture by its height", async () => {
    const meta = await sharp(await resizeToPreview(await picture(1500, 3000))).metadata();
    expect([meta.width, meta.height]).toEqual([512, 1024]);
  });
});

function project(status: Project["status"]): Project {
  return {
    id: "p1",
    userId: "u1",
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
  };
}

describe("designShownFull", () => {
  it("shows a legacy design in full and a free preview as a preview", () => {
    expect(designShownFull(design({ preview: false, projectId: null }), null)).toBe(true);
    expect(designShownFull(design({ preview: true, projectId: null }), null)).toBe(false);
  });

  it("shows a project's design in full only while the project is active", () => {
    expect(designShownFull(design({ preview: true, projectId: "p1" }), project("active"))).toBe(true);
    expect(designShownFull(design({ preview: false, projectId: "p1" }), project("revoked"))).toBe(false);
    expect(designShownFull(design({ preview: false, projectId: "p1" }), null)).toBe(false);
  });
});
