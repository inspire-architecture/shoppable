import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
});

// "server-only" throws when it is imported outside a React Server environment,
// which is what keeps server modules out of client bundles. Tests import those
// modules directly, so here it is an empty module.
vi.mock("server-only", () => ({}));
