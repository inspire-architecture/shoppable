import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { getTool } from "@/tools/registry";
import { Workspace } from "./workspace";

const labels = getDictionary("en").tools.workspace;
const tool = getTool("wall-texture")!;

function stubStatus(body: unknown, ok = true) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL) => ({ ok, url: String(input), json: async () => body }) as Response,
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Workspace", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is a region named after the tool and opens with the tool's first message", async () => {
    stubStatus({ connected: false });
    render(<Workspace tool={tool} locale="en" labels={labels} />);

    expect(screen.getByRole("region", { name: "Wall Texture workspace" })).toBeInTheDocument();
    expect(screen.getByText(tool.brief.firstMessage)).toBeInTheDocument();
    await screen.findByText(labels.notConnectedTitle);
  });

  it("asks the status endpoint and shows the not-connected notice when it says so", async () => {
    const fetchMock = stubStatus({ connected: false });
    render(<Workspace tool={tool} locale="en" labels={labels} />);

    expect(await screen.findByText(labels.notConnectedTitle)).toBeInTheDocument();
    expect(screen.getByText(labels.notConnectedBody)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/agent/status");
  });

  it("shows the not-connected notice when the status cannot be read", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    render(<Workspace tool={tool} locale="en" labels={labels} />);

    expect(await screen.findByText(labels.notConnectedTitle)).toBeInTheDocument();
  });
});
