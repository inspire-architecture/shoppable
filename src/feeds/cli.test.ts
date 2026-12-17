// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseArgs, readFeedDbEnv } from "./cli";

describe("parseArgs", () => {
  it("reads a file import", () => {
    expect(parseArgs(["--network", "awin", "--market", "de", "--file", "f.csv", "--dry-run"])).toEqual({
      network: "awin",
      market: "DE",
      file: "f.csv",
      urlEnv: null,
      dryRun: true,
      force: false,
    });
  });

  it("reads a URL import by variable name", () => {
    expect(parseArgs(["--network", "awin", "--market", "GB", "--url-env", "AWIN_FEED_URL_GB", "--force"])).toMatchObject({
      file: null,
      urlEnv: "AWIN_FEED_URL_GB",
      force: true,
    });
  });

  it.each([
    [["--market", "DE", "--file", "f"], /network/],
    [["--network", "cj", "--market", "DE", "--file", "f"], /network/],
    [["--network", "awin", "--market", "FR", "--file", "f"], /market/],
    [["--network", "awin", "--market", "DE"], /--file or --url-env/],
    [["--network", "awin", "--market", "DE", "--file", "f", "--url-env", "X"], /--file or --url-env/],
    [["--network", "awin", "--market", "DE", "--url", "https://x"], /unknown option/],
  ])("refuses %j", (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(message);
  });
});

describe("readFeedDbEnv", () => {
  it("needs the project URL and the service role key", () => {
    expect(readFeedDbEnv({})).toBeNull();
    expect(readFeedDbEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" })).toBeNull();
    expect(readFeedDbEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: " k " })).toEqual({
      url: "https://x.supabase.co",
      serviceRoleKey: "k",
    });
  });

  it("allows http only on this machine", () => {
    expect(readFeedDbEnv({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_SERVICE_ROLE_KEY: "k" })?.url).toBe(
      "http://127.0.0.1:54321",
    );
    expect(readFeedDbEnv({ NEXT_PUBLIC_SUPABASE_URL: "http://db.example", SUPABASE_SERVICE_ROLE_KEY: "k" })).toBeNull();
  });
});
