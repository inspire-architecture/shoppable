import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAuthAvailable } from "@/auth/env";
import { requireUser, type Session } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { type BillingState, emptyBillingState, memoryBillingSource } from "@/billing/memory-source";
import type { PackageCode } from "@/billing/packages";
import type { BillingSource, Project } from "@/billing/source";
import { getAccountSource } from "@/designs/current-source";
import { type MemoryState, memorySource } from "@/designs/memory-source";
import { design, stateWith } from "@/designs/test-helpers";
import type { StoredDesignWithItems } from "@/designs/types";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import DesignPage from "../designs/[id]/page";
import ProjectPage from "./[id]/page";
import ProjectsPage from "./page";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
  useRouter: () => ({ refresh }),
}));
vi.mock("@/auth/env", () => ({ isAuthAvailable: vi.fn(() => true) }));
vi.mock("@/auth/session", () => ({ requireUser: vi.fn(), getSession: vi.fn() }));
vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn() }));
vi.mock("@/designs/current-source", () => ({ getAccountSource: vi.fn() }));
vi.mock("@/designs/actions", () => ({ deleteDesignAction: vi.fn() }));

const SAM: Session = {
  userId: "11111111-1111-4111-8111-111111111111",
  email: "sam@example.com",
  emailConfirmed: true,
  name: "Sam",
};
const OTHER = "44444444-4444-4444-8444-444444444444";
const t = getBillingCopy("en");

let billingState: BillingState;
let billing: BillingSource;
let designs: MemoryState;

beforeEach(() => {
  billingState = emptyBillingState();
  billing = memoryBillingSource(billingState);
  designs = stateWith([]);
  vi.mocked(isAuthAvailable).mockReturnValue(true);
  vi.mocked(getBillingSource).mockReset().mockResolvedValue(billing);
  vi.mocked(getAccountSource).mockReset().mockImplementation(async () => memorySource(designs));
  vi.mocked(requireUser).mockReset().mockResolvedValue(SAM);
  refresh.mockReset();
});

/** A paid project of the package, as the webhook leaves it. */
async function paidProject(packageCode: PackageCode, userId = SAM.userId): Promise<Project> {
  const order = await billing.createOrder({
    userId,
    customerEmail: "sam@example.com",
    packageCode,
    currency: "EUR",
    locale: "en",
    amountMinor: 990,
    designId: null,
    consentAt: "2026-12-17T10:00:00.000Z",
    consentVersion: "2026-12-17",
  });
  await billing.setOrderSession(order.id, `cs_${order.id}`);
  await billing.fulfilOrder({
    orderId: order.id,
    sessionId: `cs_${order.id}`,
    paymentIntent: `pi_${order.id}`,
    amountMinor: 990,
    currency: "EUR",
  });
  const project = billingState.projects.find((p) => p.orderId === order.id);
  if (!project) throw new Error("no project");
  return project;
}

/** Puts a design of the user into the project's room, as attach_design does. */
function inRoom(project: Project, room: string, patch: Partial<StoredDesignWithItems> = {}, chosen = false) {
  const made = design({ userId: SAM.userId, projectId: project.id, room, preview: false, ...patch });
  designs.designs.push(made);
  project.designsUsed += 1;
  const slot = project.rooms.find((r) => r.room === room);
  if (slot === undefined) project.rooms.push({ room, chosenDesignId: chosen ? made.id : null });
  else if (chosen) slot.chosenDesignId = made.id;
  billingState.designs.set(made.id, { userId: SAM.userId, projectId: project.id, room, preview: false });
  return made;
}

const listProps = (locale = "en") => ({ params: Promise.resolve({ locale }) });
const projectProps = (id: string, locale = "en") => ({ params: Promise.resolve({ locale, id }) });
const designProps = (id: string) => ({ params: Promise.resolve({ locale: "en", id }) });

describe("the project pages while payments are off", () => {
  it("are not found", async () => {
    vi.mocked(getBillingSource).mockResolvedValue(null);
    await expect(ProjectsPage(listProps())).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(ProjectPage(projectProps("22222222-2222-4222-8222-222222222222"))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("projects page", () => {
  it("says so when there are no projects, with the way to the packages", async () => {
    render(await ProjectsPage(listProps()));
    expect(screen.getByText(t.projects.empty)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(t.projects.toPricing) })).toHaveAttribute("href", "/en/pricing");
  });

  it("lists the user's projects with the designs left and a link to each", async () => {
    const mine = await paidProject("complete");
    await paidProject("smart", OTHER);

    render(await ProjectsPage(listProps()));

    expect(screen.queryByText("Smart Shopping")).toBeNull();
    const item = screen.getByText("Complete Home").closest("li")!;
    expect(within(item).getByText(/15 designs left/)).toBeInTheDocument();
    expect(within(item).getByRole("link", { name: t.projects.open })).toHaveAttribute(
      "href",
      `/en/account/projects/${mine.id}`,
    );
  });
});

describe("project page", () => {
  it("is not found for another user's project", async () => {
    const theirs = await paidProject("smart", OTHER);
    await expect(ProjectPage(projectProps(theirs.id))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("groups the designs by room and marks the chosen one", async () => {
    const project = await paidProject("complete");
    const chosen = inRoom(project, "Kitchen", { title: "Kitchen, chosen" }, true);
    const other = inRoom(project, "Kitchen", { title: "Kitchen, other" });
    inRoom(project, "Hall", { title: "Hall, first" }, true);

    render(await ProjectPage(projectProps(project.id)));

    const kitchen = screen.getByRole("region", { name: "Kitchen" });
    expect(within(kitchen).getAllByRole("listitem")).toHaveLength(2);
    const chosenItem = within(kitchen).getByText("Kitchen, chosen").closest("li")!;
    expect(within(chosenItem).getByText(t.projects.chosen)).toBeInTheDocument();
    const otherItem = within(kitchen).getByText("Kitchen, other").closest("li")!;
    expect(within(otherItem).getByRole("button", { name: t.projects.choose })).toBeInTheDocument();
    expect(within(otherItem).getByRole("link", { name: "Kitchen, other" })).toHaveAttribute(
      "href",
      `/en/account/designs/${other.id}`,
    );
    expect(chosen.id).not.toBe(other.id);
    expect(screen.getByRole("region", { name: "Hall" })).toBeInTheDocument();
  });

  it("chooses a design for its room and shows the page again", async () => {
    const project = await paidProject("complete");
    inRoom(project, "Kitchen", {}, true);
    const other = inRoom(project, "Kitchen", { title: "Kitchen, other" });
    const fetchMock = vi.fn(async () => Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    render(await ProjectPage(projectProps(project.id)));
    fireEvent.click(screen.getByRole("button", { name: t.projects.choose }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`/api/projects/${project.id}/rooms`);
    expect(JSON.parse(String(init.body))).toEqual({ room: "Kitchen", designId: other.id });
    vi.unstubAllGlobals();
  });

  it("hides the budget breakdown for Basic", async () => {
    const project = await paidProject("basic");
    inRoom(project, "Room 1", {}, true);

    render(await ProjectPage(projectProps(project.id)));

    expect(screen.queryByRole("heading", { name: t.projects.breakdownTitle })).toBeNull();
    expect(screen.queryByRole("heading", { name: t.projects.homeListTitle })).toBeNull();
  });

  it("shows the budget breakdown for Smart Shopping, in minor units, without a home list", async () => {
    const project = await paidProject("smart");
    inRoom(project, "Living room", {}, true);

    render(await ProjectPage(projectProps(project.id)));

    const table = screen.getByRole("table", { name: t.projects.breakdownTitle });
    // The test design: a sofa at £683 and a table at £213.
    expect(within(table).getByText("Sofa")).toBeInTheDocument();
    expect(within(table).getByText("£683.00")).toBeInTheDocument();
    expect(within(table).getAllByText("£896.00").length).toBeGreaterThan(0);
    expect(screen.queryByRole("heading", { name: t.projects.homeListTitle })).toBeNull();
  });

  it("shows the home list with a CSV link for Complete Home", async () => {
    const project = await paidProject("complete");
    inRoom(project, "Hall", {}, true);

    render(await ProjectPage(projectProps(project.id)));

    expect(screen.getByRole("heading", { name: t.projects.homeListTitle })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.projects.csv })).toHaveAttribute(
      "href",
      `/api/projects/${project.id}/list?locale=en`,
    );
  });

  it("says that a revoked package's designs are previews", async () => {
    const project = await paidProject("smart");
    project.status = "revoked";

    render(await ProjectPage(projectProps(project.id)));

    expect(screen.getByText(t.projects.revoked)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.projects.choose })).toBeNull();
  });

  it("shows neither the breakdown nor the home list of a revoked package", async () => {
    const project = await paidProject("complete");
    inRoom(project, "Hall", {}, true);
    project.status = "revoked";

    render(await ProjectPage(projectProps(project.id)));

    expect(screen.queryByRole("heading", { name: t.projects.breakdownTitle })).toBeNull();
    expect(screen.queryByRole("heading", { name: t.projects.homeListTitle })).toBeNull();
    expect(screen.queryByRole("link", { name: t.projects.csv })).toBeNull();
  });
});

describe("design page while payments are on", () => {
  function freePreview() {
    const made = design({ userId: SAM.userId, preview: true });
    designs.designs.push(made);
    return made;
  }

  it("offers the packages to unlock a preview when no project has designs left", async () => {
    const preview = freePreview();
    render(await DesignPage(designProps(preview.id)));
    expect(screen.getByRole("link", { name: t.unlock.buy })).toHaveAttribute(
      "href",
      `/en/pricing?design=${preview.id}`,
    );
  });

  it("offers a design of an active project to unlock a preview", async () => {
    await paidProject("complete");
    const preview = freePreview();
    render(await DesignPage(designProps(preview.id)));
    expect(screen.getByRole("button", { name: "Use one design from Complete Home" })).toBeInTheDocument();
  });

  it("marks a design of an active project as paid, with nothing to unlock", async () => {
    const project = await paidProject("smart");
    const paid = inRoom(project, "Room 1", {}, true);
    render(await DesignPage(designProps(paid.id)));
    expect(screen.getByText(t.unlock.paid)).toBeInTheDocument();
    expect(screen.queryByTestId("unlock")).toBeNull();
    expect(screen.getByRole("link", { name: t.unlock.download })).toHaveAttribute(
      "href",
      `/api/designs/${paid.id}/picture?kind=render&size=full&download=1`,
    );
  });

  it("says a design of a revoked project is a preview, without an unlock that could not work", async () => {
    const project = await paidProject("smart");
    const made = inRoom(project, "Room 1", {}, true);
    project.status = "revoked";
    render(await DesignPage(designProps(made.id)));
    expect(screen.queryByText(t.unlock.paid)).toBeNull();
    expect(screen.queryByTestId("unlock")).toBeNull();
    expect(screen.getByText(t.projects.revoked)).toBeInTheDocument();
  });

  it("shows neither while payments are off", async () => {
    vi.mocked(getBillingSource).mockResolvedValue(null);
    const preview = freePreview();
    render(await DesignPage(designProps(preview.id)));
    expect(screen.queryByTestId("unlock")).toBeNull();
    expect(screen.queryByText(t.unlock.paid)).toBeNull();
  });
});
