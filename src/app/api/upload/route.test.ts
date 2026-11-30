// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { uploadImage } from "@/agent/storage";
import { getSession, type Session } from "@/auth/session";
import { POST } from "./route";

vi.mock("@/agent/storage", () => ({ uploadImage: vi.fn() }));
vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));

const SAM: Session = { userId: "user-sam", email: "sam@example.com", emailConfirmed: true, name: "Sam" };
const ORIGIN = { origin: "http://localhost" };
const FAL = "fal-test-key-id:fal-test-key-secret";
const STORED_URL = "https://files.example/uploads/room.jpg";
const MAX_BYTES = 4 * 1024 * 1024;

const jpegBytes = new Uint8Array(
  readFileSync(path.join(process.cwd(), "public/designs/box-room-home-office/before.jpg")),
);

function post(file: File | string | null, headers: Record<string, string> = ORIGIN): Request {
  const form = new FormData();
  if (file !== null) {
    form.set("file", file);
  }
  return new Request("http://localhost/api/upload", { method: "POST", body: form, headers });
}

function jpegFile(name = "room.jpg"): File {
  return new File([jpegBytes], name, { type: "image/jpeg" });
}

let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  vi.mocked(getSession).mockReset().mockResolvedValue(SAM);
  vi.stubEnv("FAL_KEY", FAL);
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test-0123456789");
  vi.mocked(uploadImage).mockReset().mockResolvedValue(STORED_URL);
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  logged.mockRestore();
});

describe("POST /api/upload", () => {
  it("stores an image and returns its URL and size", async () => {
    const response = await POST(post(jpegFile()));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: STORED_URL, width: 1024, height: 768 });
    expect(uploadImage).toHaveBeenCalledTimes(1);
    const [stored, key] = vi.mocked(uploadImage).mock.calls[0];
    expect(stored.size).toBe(jpegBytes.byteLength);
    expect(stored.type).toBe("image/jpeg");
    expect(key).toBe(FAL);
  });

  it("requires a signed-in user with a confirmed email address before doing any work", async () => {
    for (const session of [null, { ...SAM, emailConfirmed: false }]) {
      vi.mocked(getSession).mockResolvedValue(session);
      const response = await POST(post(jpegFile()));
      expect(response.status).toBe(401);
      expect(response.headers.get("content-type")).toContain("application/json");
      expect((await response.json()).reason).toBe(session === null ? "signed-out" : "unconfirmed");
    }
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("is not opened by the access code of earlier versions", async () => {
    vi.stubEnv("TOOLS_ACCESS_CODE", "let-me-in-please");
    vi.mocked(getSession).mockResolvedValue(null);

    const response = await POST(post(jpegFile(), { ...ORIGIN, "x-access-code": "let-me-in-please" }));

    expect(response.status).toBe(401);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("refuses an upload that another site sent", async () => {
    const response = await POST(post(jpegFile(), { origin: "https://evil.example" }));

    expect(response.status).toBe(403);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  // Review Focus 7
  it("answers 400 with a readable message for a file that is not an image", async () => {
    const notImages = [
      new File(["just some text"], "notes.txt", { type: "text/plain" }),
      new File(["%PDF-1.7 not a picture"], "plan.pdf", { type: "application/pdf" }),
      // A wrong label does not make it an image.
      new File(["just some text"], "room.jpg", { type: "image/jpeg" }),
      new File(["GIF89a\u0001\u0000\u0001\u0000"], "room.gif", { type: "image/gif" }),
      new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], "room.svg", { type: "image/svg+xml" }),
      new File([], "empty.jpg", { type: "image/jpeg" }),
    ];
    for (const file of notImages) {
      const response = await POST(post(file));
      expect(response.status, file.name).toBe(400);
      const body = await response.json();
      expect(body.error, file.name).toMatch(/JPEG, PNG or WebP/);
    }
    expect(uploadImage).not.toHaveBeenCalled();
  });

  // Review Focus 7
  it("answers 400 with a readable message for a file over 4 MB", async () => {
    const big = new Uint8Array(MAX_BYTES + 1);
    big.set(jpegBytes);
    const response = await POST(post(new File([big], "huge.jpg", { type: "image/jpeg" })));

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/4 MB/);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("accepts a file of exactly 4 MB", async () => {
    const big = new Uint8Array(MAX_BYTES);
    big.set(jpegBytes);
    const response = await POST(post(new File([big], "large.jpg", { type: "image/jpeg" })));
    expect(response.status).toBe(200);
  });

  it("never takes a request body that a Vercel function would refuse", async () => {
    // Vercel turns away request bodies over about 4.5 MB before the function
    // runs. The largest file plus its multipart wrapping stays under that.
    const VERCEL_BODY_LIMIT = 4.5 * 1000 * 1000;
    const big = new Uint8Array(MAX_BYTES);
    big.set(jpegBytes);
    const request = post(new File([big], "large.jpg", { type: "image/jpeg" }));
    const sent = (await request.clone().arrayBuffer()).byteLength;

    expect(sent).toBeLessThan(VERCEL_BODY_LIMIT);
    expect((await POST(request)).status).toBe(200);
  });

  it("refuses a body that announces more than the limit without reading it", async () => {
    const request = new Request("http://localhost/api/upload", {
      method: "POST",
      headers: {
        ...ORIGIN,
        "content-type": "multipart/form-data; boundary=x",
        "content-length": String(MAX_BYTES * 2),
      },
      body: "--x--",
    });
    const response = await POST(request);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/4 MB/);
  });

  it("answers 400 when there is no file", async () => {
    for (const request of [
      post(null),
      post("a string, not a file"),
      new Request("http://localhost/api/upload", {
        method: "POST",
        headers: { ...ORIGIN, "content-type": "application/json" },
        body: JSON.stringify({ file: "nope" }),
      }),
    ]) {
      const response = await POST(request);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toEqual(expect.any(String));
    }
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("answers 503 when image storage is not connected", async () => {
    vi.stubEnv("FAL_KEY", "");
    const response = await POST(post(jpegFile()));
    expect(response.status).toBe(503);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("answers 502 without detail when storage fails", async () => {
    vi.mocked(uploadImage).mockRejectedValue(new Error(`upstream said no to ${FAL}`));
    const response = await POST(post(jpegFile()));

    expect(response.status).toBe(502);
    const body = await response.text();
    expect(body).not.toContain(FAL);
    expect(body).not.toContain("upstream");
    const logLines = logged.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(logLines).not.toContain(FAL);
  });
});
