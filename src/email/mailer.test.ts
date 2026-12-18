// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { getMailer, memoryMailer, type Email } from "./mailer";

const email: Email = { to: "a@example.com", subject: "Hi", html: "<p>Hi</p>", text: "Hi" };
const configured = { RESEND_API_KEY: "re_test_key", EMAIL_FROM: "Roomlinq <orders@roomlinq.com>" };

function capture(status = 200, body = "{}") {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = (async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(body, { status });
  }) as typeof fetch;
  return { calls, fetchFn };
}

afterEach(() => vi.restoreAllMocks());

describe("getMailer", () => {
  it("posts the email to Resend with the key and the configured sender", async () => {
    const { calls, fetchFn } = capture();
    await getMailer(configured, fetchFn).send(email);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(calls[0].init.method).toBe("POST");
    const headers = new Headers(calls[0].init.headers);
    expect(headers.get("authorization")).toBe("Bearer re_test_key");
    expect(headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      from: "Roomlinq <orders@roomlinq.com>",
      to: ["a@example.com"],
      subject: "Hi",
      html: "<p>Hi</p>",
      text: "Hi",
    });
  });

  it("gives up on Resend after a few seconds, so a hung send cannot hold up the webhook", async () => {
    const { calls, fetchFn } = capture();
    await getMailer(configured, fetchFn).send(email);
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal);
  });

  it("throws a fixed message, without Resend's answer, when the send fails", async () => {
    const { fetchFn } = capture(422, '{"message":"secret detail"}');
    const failure = getMailer(configured, fetchFn).send(email);
    await expect(failure).rejects.toThrow("The email could not be sent.");
    await expect(getMailer(configured, fetchFn).send(email)).rejects.not.toThrow(/secret detail/);
  });

  it("is a no-op that logs once when the key or the sender is missing", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { calls, fetchFn } = capture();
    const mailer = getMailer({ RESEND_API_KEY: "re_test_key" }, fetchFn);
    await mailer.send(email);
    await mailer.send(email);
    await getMailer({ EMAIL_FROM: "x@example.com" }, fetchFn).send(email);
    expect(calls).toHaveLength(0);
    expect(log.mock.calls.filter(([m]) => m === "[email] not configured").length).toBeGreaterThanOrEqual(1);
    expect(log.mock.calls.length).toBeLessThanOrEqual(1);
  });
});

describe("memoryMailer", () => {
  it("keeps what it was asked to send", async () => {
    const mailer = memoryMailer();
    await mailer.send(email);
    expect(mailer.sent).toEqual([email]);
  });
});
