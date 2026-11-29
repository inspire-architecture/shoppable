// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const ANTHROPIC = "sk-ant-test-0123456789";
const FAL = "fal-test-key-id:fal-test-key-secret";
const CODE = "let-me-in-please";

function env(values: { anthropic?: string; fal?: string; code?: string }) {
  vi.stubEnv("ANTHROPIC_API_KEY", values.anthropic);
  vi.stubEnv("FAL_KEY", values.fal);
  vi.stubEnv("TOOLS_ACCESS_CODE", values.code);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/agent/status", () => {
  // Review Focus 4
  it("reports connected: false unless both keys are set", async () => {
    const cases = [
      {},
      { anthropic: ANTHROPIC },
      { fal: FAL },
      { anthropic: ANTHROPIC, code: CODE },
      { fal: FAL, code: CODE },
      { anthropic: "", fal: FAL, code: CODE },
      { anthropic: ANTHROPIC, fal: "   ", code: CODE },
    ];
    for (const values of cases) {
      env(values);
      const response = GET();
      expect(response.status).toBe(200);
      expect(await response.json(), JSON.stringify(values)).toEqual({ connected: false });
    }
  });

  it("reports connected: true when both keys and the access code are set", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, code: CODE });
    expect(await GET().json()).toEqual({ connected: true });
  });

  it("reports connected: false while no access code is set, because every request would be refused", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL });
    expect(await GET().json()).toEqual({ connected: false });
  });

  it("never returns key material", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, code: CODE });
    const response = GET();
    const body = await response.text();
    const headers = JSON.stringify([...response.headers.entries()]);
    for (const secret of [ANTHROPIC, FAL, CODE, "sk-ant", "fal-test"]) {
      expect(body).not.toContain(secret);
      expect(headers).not.toContain(secret);
    }
    expect(Object.keys(JSON.parse(body))).toEqual(["connected"]);
  });

  it("is not cached", () => {
    expect(GET().headers.get("cache-control")).toBe("no-store");
  });
});
