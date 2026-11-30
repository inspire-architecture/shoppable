import { describe, expect, it } from "vitest";
import { en } from "./en";

/** Every string in a part of the dictionary, with its path. */
function strings(value: unknown, path: string): [string, string][] {
  if (typeof value === "string") {
    return [[path, value]];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => strings(item, `${path}[${index}]`));
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => strings(item, `${path}.${key}`));
  }
  return [];
}

const copy = [
  ...strings(en.meta, "meta"),
  ...strings(en.nav, "nav"),
  ...strings(en.landing, "landing"),
  ...strings(en.demo, "demo"),
  ...strings(en.explore, "explore"),
  ...strings(en.footer, "footer"),
  ...strings(en.tools, "tools"),
  ...strings(en.auth, "auth"),
  ...strings(en.account, "account"),
];

describe("English copy", () => {
  it("uses no exclamation marks", () => {
    for (const [path, text] of copy) {
      expect(text, path).not.toMatch(/!/);
    }
  });

  it("does not say that the tool can be used today", () => {
    for (const [path, text] of copy) {
      expect(text, path).not.toMatch(/\b(try it|sign up|get started|available now|start now)\b/i);
    }
  });

  it("claims no partners, users, ratings or reviews", () => {
    for (const [path, text] of copy) {
      expect(text, path).not.toMatch(
        /\b(trusted by|our partners|partnered with|customers love|testimonial|rated|stars|reviews)\b/i,
      );
    }
  });

  it("marks at most one phrase for emphasis in a string", () => {
    for (const [path, text] of copy) {
      expect((text.match(/\*/g) ?? []).length, path).toBeLessThanOrEqual(2);
    }
  });

  it("keeps the demo's labels to strings, so they can be passed to a client component", () => {
    expect(() => JSON.stringify(en.demo)).not.toThrow();
    expect(JSON.parse(JSON.stringify(en.demo))).toEqual(en.demo);
  });

  it("keeps the workspace's labels to strings, so they can be passed to a client component", () => {
    expect(JSON.parse(JSON.stringify(en.tools.workspace))).toEqual(en.tools.workspace);
  });

  it("says on the tools pages that the tools are in development and need an account", () => {
    expect(en.tools.intro).toMatch(/in development and need an account to use/);
    expect(en.tools.page.status).toMatch(/needs an account to use/);
    expect(en.tools.description).toMatch(/in development/);
  });

  it("mentions no access code anywhere: the tools are behind sign-in now", () => {
    for (const [path, text] of strings(en, "en")) {
      expect(text, path).not.toMatch(/access code/i);
    }
  });

  it("no longer says that the site has no accounts or cookies", () => {
    for (const [path, text] of strings(en.landing.faq, "landing.faq")) {
      expect(text, path).not.toMatch(/no sign-up|no accounts|no cookies/i);
    }
  });

  it("never tells a visitor whether an email address has an account", () => {
    for (const [path, text] of strings(en.auth, "auth")) {
      expect(text, path).not.toMatch(
        /already (registered|exists|in use|taken)|no account (with|for|uses)|not registered|does not exist|unknown (email|address)|wrong password|incorrect password/i,
      );
    }
  });

  it("keeps the account menu's labels to strings, so they can be passed to a client component", () => {
    expect(JSON.parse(JSON.stringify(en.auth))).toEqual(en.auth);
  });

  it("does not say that the tools are open to everyone", () => {
    for (const [path, text] of strings(en.tools, "tools")) {
      expect(text, path).not.toMatch(/\b(available to everyone|open to everyone|free to use|anyone can)\b/i);
    }
  });

  it("says in the hero, the demo caption and the tools intro that this is not yet usable", () => {
    expect(en.landing.hero.label).toMatch(/In development/);
    expect(en.landing.hero.promise).toMatch(/in development/);
    expect(en.demo.caption).toMatch(/will work/);
    expect(en.landing.tools.intro).toMatch(/cannot be used yet/);
  });
});
