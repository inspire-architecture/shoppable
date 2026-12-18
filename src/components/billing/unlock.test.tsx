import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StatusProject } from "@/agent/status";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { Unlock } from "./unlock";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const copy = getBillingCopy("en");
const DESIGN = "99999999-9999-4999-8999-999999999999";
const project: StatusProject = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Complete Home",
  packageCode: "complete",
  designsLeft: 3,
  rooms: ["Kitchen"],
  roomsLeft: 4,
};

function answer(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => refresh.mockReset());
afterEach(() => vi.unstubAllGlobals());

describe("Unlock", () => {
  it("links to the packages, with the design, when no project has designs left", () => {
    render(<Unlock locale="en" designId={DESIGN} projects={[{ ...project, designsLeft: 0 }]} />);
    expect(screen.getByRole("link", { name: copy.unlock.buy })).toHaveAttribute("href", `/en/pricing?design=${DESIGN}`);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("uses one design of the project for the room, then shows the page again", async () => {
    const fetchMock = vi.fn(async () => answer(200, { result: "ok" }));
    vi.stubGlobal("fetch", fetchMock);
    render(<Unlock locale="en" designId={DESIGN} projects={[project]} />);

    expect(screen.getByLabelText(copy.unlock.room)).toHaveValue("Kitchen");
    fireEvent.change(screen.getByLabelText(copy.unlock.room), { target: { value: " Bedroom " } });
    fireEvent.click(screen.getByRole("button", { name: "Use one design from Complete Home" }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`/api/projects/${project.id}/attach`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ designId: DESIGN, room: "Bedroom" });
  });

  it("says why when the project refuses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => answer(409, { result: "used-up" })));
    render(<Unlock locale="en" designId={DESIGN} projects={[project]} />);

    fireEvent.click(screen.getByRole("button", { name: "Use one design from Complete Home" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(copy.unlock.failed["used-up"]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("says it failed when the request does not get through", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    render(<Unlock locale="en" designId={DESIGN} projects={[project]} />);

    fireEvent.click(screen.getByRole("button", { name: "Use one design from Complete Home" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(copy.unlock.failed.error);
  });
});
