import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeXhr, imageFile } from "./test-helpers";
import { MAX_UPLOAD_BYTES, checkImageFile, uploadImage } from "./upload";

beforeEach(() => {
  FakeXhr.reset();
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("uploadImage", () => {
  it("posts the file as the form field “file” to the upload endpoint, with the access code", () => {
    const file = imageFile();
    void uploadImage(file, "the-code");

    const xhr = FakeXhr.last;
    expect(xhr.method).toBe("POST");
    expect(xhr.url).toBe("/api/upload");
    expect(xhr.headers["x-access-code"]).toBe("the-code");
    expect(xhr.body?.get("file")).toBe(file);
    // The browser sets the multipart boundary itself.
    expect(xhr.headers["content-type"]).toBeUndefined();
  });

  it("reports progress as a share between 0 and 1", () => {
    const onProgress = vi.fn();
    void uploadImage(imageFile(), "the-code", { onProgress });

    FakeXhr.last.progress(512, 2048);
    FakeXhr.last.progress(2048, 2048);
    FakeXhr.last.progress(4096, 2048);

    expect(onProgress.mock.calls.map((call) => call[0])).toEqual([0.25, 1, 1]);
  });

  it("resolves with the stored URL and the picture's size", async () => {
    const result = uploadImage(imageFile(), "the-code");
    FakeXhr.last.respond(200, { url: "https://v3.fal.media/files/room.jpg", width: 4032, height: 3024 });

    expect(await result).toEqual({
      ok: true,
      url: "https://v3.fal.media/files/room.jpg",
      width: 4032,
      height: 3024,
    });
  });

  it("passes on the server's readable message when the file is refused", async () => {
    const result = uploadImage(imageFile("notes.txt", "text/plain"), "the-code");
    FakeXhr.last.respond(400, {
      error: "The file is not an image we can use. Upload a JPEG, PNG or WebP image.",
    });

    expect(await result).toEqual({
      ok: false,
      reason: "refused",
      status: 400,
      message: "The file is not an image we can use. Upload a JPEG, PNG or WebP image.",
    });
  });

  it("reports a wrong access code as a refusal with status 401", async () => {
    const result = uploadImage(imageFile(), "wrong");
    FakeXhr.last.respond(401, { error: "A valid access code is required." });

    expect(await result).toMatchObject({ ok: false, reason: "refused", status: 401 });
  });

  it("has no message when the refusal is not JSON", async () => {
    const result = uploadImage(imageFile(), "the-code");
    FakeXhr.last.respond(502, "<html>Bad gateway</html>");

    expect(await result).toEqual({ ok: false, reason: "refused", status: 502, message: null });
  });

  it("treats a success without a usable URL and size as a failure", async () => {
    for (const body of [
      {},
      { url: "http://v3.fal.media/room.jpg", width: 10, height: 10 },
      { url: "https://v3.fal.media/room.jpg", width: 0, height: 10 },
      { url: "https://v3.fal.media/room.jpg", width: "10", height: 10 },
    ]) {
      const result = uploadImage(imageFile(), "the-code");
      FakeXhr.last.respond(200, body);
      expect(await result).toEqual({ ok: false, reason: "refused", status: 200, message: null });
    }
  });

  it("reports a request that got no answer as a network failure", async () => {
    const result = uploadImage(imageFile(), "the-code");
    FakeXhr.last.fail();

    expect(await result).toEqual({ ok: false, reason: "network", status: 0, message: null });
  });

  it("aborts the request when its signal is aborted", async () => {
    const controller = new AbortController();
    const result = uploadImage(imageFile(), "the-code", { signal: controller.signal });

    controller.abort();

    expect(FakeXhr.last.aborted).toBe(true);
    expect(await result).toEqual({ ok: false, reason: "aborted", status: 0, message: null });
  });
});

describe("checkImageFile", () => {
  it("accepts JPEG, PNG and WebP files of up to 12 MB", () => {
    expect(MAX_UPLOAD_BYTES).toBe(12 * 1024 * 1024);
    expect(checkImageFile(imageFile("a.jpg", "image/jpeg"))).toBeNull();
    expect(checkImageFile(imageFile("a.png", "image/png"))).toBeNull();
    expect(checkImageFile(imageFile("a.webp", "image/webp", MAX_UPLOAD_BYTES))).toBeNull();
  });

  it("leaves a file without a declared type to the server", () => {
    expect(checkImageFile(imageFile("a", ""))).toBeNull();
  });

  it("turns away a file that is too large or plainly not an image", () => {
    expect(checkImageFile(imageFile("a.jpg", "image/jpeg", MAX_UPLOAD_BYTES + 1))).toBe("tooLarge");
    expect(checkImageFile(imageFile("a.pdf", "application/pdf"))).toBe("notImage");
    expect(checkImageFile(imageFile("a.gif", "image/gif"))).toBe("notImage");
  });
});
