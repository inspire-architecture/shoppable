// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AGENT_MODEL, isConnected, readAgentEnv } from "./config";

const SUPABASE = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
};

function env(values: Record<string, string | undefined>) {
  for (const name of ["ANTHROPIC_API_KEY", "FAL_KEY", "AGENT_MODEL", "TOOLS_ACCESS_CODE", ...Object.keys(SUPABASE)]) {
    vi.stubEnv(name, values[name]);
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("readAgentEnv", () => {
  it("reads the two keys and the model, and nothing called an access code", () => {
    env({ ANTHROPIC_API_KEY: " a ", FAL_KEY: "f", TOOLS_ACCESS_CODE: "let-me-in" });

    expect(readAgentEnv()).toEqual({ anthropicApiKey: "a", falKey: "f", model: DEFAULT_AGENT_MODEL });
    expect(JSON.stringify(readAgentEnv())).not.toContain("let-me-in");
  });
});

describe("isConnected", () => {
  it("needs the model key, the image key and sign-in", () => {
    env({ ANTHROPIC_API_KEY: "a", FAL_KEY: "f", ...SUPABASE });
    expect(isConnected(readAgentEnv())).toBe(true);

    env({ ANTHROPIC_API_KEY: "a", FAL_KEY: "f" });
    expect(isConnected(readAgentEnv())).toBe(false);

    env({ ANTHROPIC_API_KEY: "a", ...SUPABASE });
    expect(isConnected(readAgentEnv())).toBe(false);

    env({ FAL_KEY: "f", ...SUPABASE });
    expect(isConnected(readAgentEnv())).toBe(false);
  });

  it("is not opened by an access code any more", () => {
    env({ ANTHROPIC_API_KEY: "a", FAL_KEY: "f", TOOLS_ACCESS_CODE: "let-me-in" });
    expect(isConnected(readAgentEnv())).toBe(false);
  });
});

describe("the access code of earlier versions", () => {
  function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return sources(full);
      }
      return /\.(?:ts|tsx|css)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
    });
  }

  it("is read and sent nowhere in the source", () => {
    const offenders = sources(path.join(process.cwd(), "src")).filter((file) =>
      /TOOLS_ACCESS_CODE|x-access-code|access-code|accessCode/i.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
