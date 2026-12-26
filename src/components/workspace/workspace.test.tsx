import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent } from "@/agent/events";
import { agentRequestSchema } from "@/agent/request";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { getDictionary } from "@/i18n/get-dictionary";
import { getTool } from "@/tools/registry";
import {
  controlledStream,
  FakeXhr,
  imageFile,
  jsonResponse,
  streamResponse,
  stubImageBrowser,
} from "./test-helpers";
import { Workspace } from "./workspace";

const labels = getDictionary("en").tools.workspace;
const PHOTO_URL = "https://v3.fal.media/files/b/room.jpg";
const RENDER_URL = "https://v3.fal.media/files/b/render.jpg";

type AgentCall = { url: string; headers: Headers; body: unknown; init: RequestInit | undefined };
type AgentHandler = (call: AgentCall) => Response | Promise<Response>;
type Standing = {
  connected?: boolean;
  account?: string;
  designs?: { used: number; limit: number } | null;
  projects?: unknown[];
};

/**
 * A fetch that answers the status endpoint and hands every agent request to
 * `agent`. By default the agent is connected and the visitor is signed in
 * with one of three free designs used.
 */
type RegionAnswer = { country: string | null; market: "GB" | "DE"; served: boolean | null };

function stubFetch(
  options: { status?: Standing | "fail"; agent?: AgentHandler; region?: RegionAnswer | Promise<RegionAnswer> } = {},
) {
  const calls: AgentCall[] = [];
  const state = { agent: options.agent ?? (() => streamResponse([{ type: "done" }])) };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === "/api/agent/status") {
      if (options.status === "fail") {
        throw new TypeError("Failed to fetch");
      }
      return jsonResponse(200, {
        connected: true,
        account: "ok",
        designs: { used: 1, limit: 3 },
        ...options.status,
      });
    }
    if (url.startsWith("/api/region")) {
      const region = await (options.region ?? { country: null, market: "GB", served: null });
      return jsonResponse(200, region);
    }
    if (url.startsWith("/api/agent/")) {
      const call = { url, headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) as unknown, init };
      calls.push(call);
      return state.agent(call);
    }
    throw new Error(`unexpected request to ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock, setAgent: (agent: AgentHandler) => (state.agent = agent) };
}

const notConnected: Standing = { connected: false, account: "signed-out", designs: null };

function open(slug = "interior-design") {
  return render(<Workspace tool={getTool(slug)!} locale="en" labels={labels} />);
}

/** Opens a workspace whose agent is connected, for a signed-in user. */
async function openReady(slug = "interior-design") {
  const view = open(slug);
  await screen.findByRole("textbox", { name: "Message" });
  return view;
}

const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
const log = () => screen.getByRole("list", { name: "Conversation" });

/**
 * Chooses a file for a picture and waits until its upload has started: the
 * picture is first made ready in the browser, which takes a moment.
 */
async function pick(label: string, file: File = imageFile()) {
  const before = FakeXhr.instances.length;
  fireEvent.change(screen.getByLabelText(label), { target: { files: [file] } });
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(before + 1));
}

function say(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.keyDown(box(), { key: "Enter" });
}

function lastReply(): HTMLElement {
  const replies = document.querySelectorAll<HTMLElement>('[data-role="assistant"]');
  return replies[replies.length - 1];
}

function partsOf(reply: HTMLElement): (string | null)[] {
  return [...reply.querySelectorAll("[data-part]")].map((part) => part.getAttribute("data-part"));
}

const renderEvent: AgentEvent = {
  type: "render",
  imageUrl: RENDER_URL,
  items: [
    { productId: "navy-velvet-sofa-gb", name: "Navy velvet three-seater sofa", price: 899, quantity: 1, illustrative: true },
    { productId: "oak-bedside-table-gb", name: "Oak bedside table with drawer and open shelf", price: 89, quantity: 2, illustrative: true },
  ],
  total: 1077,
  currency: "GBP",
};

beforeEach(() => {
  FakeXhr.reset();
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
  sessionStorage.clear();
  localStorage.clear();
  // A browser that cannot preview a file: the stored picture is shown instead.
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
    throw new Error("no previews in this browser");
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  // jsdom decodes no images and has no canvas: a 4000×3000 photo, by default.
  stubImageBrowser();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("Workspace: opening", () => {
  it("is a region named after the tool and opens with the tool's first message from the agent", async () => {
    stubFetch({ status: notConnected });
    open("wall-texture");

    const region = screen.getByRole("region", { name: "Wall Texture workspace" });
    const first = within(region).getByText(getTool("wall-texture")!.brief.firstMessage);
    expect(first.closest("[data-role]")).toHaveAttribute("data-role", "assistant");
    await screen.findByText(labels.connection.notConnectedTitle);
  });

  it("shows the not-connected notice instead of the composer when the agent is not connected", async () => {
    const { fetchMock } = stubFetch({ status: notConnected });
    open();

    expect(await screen.findByText(labels.connection.notConnectedTitle)).toBeInTheDocument();
    expect(screen.getByText(labels.connection.notConnectedBody)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(screen.queryByLabelText("Add a room photo")).toBeNull();
    // Only the status and the visitor's region are asked; nothing reaches an agent.
    expect(fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => !url.startsWith("/api/region"))).toEqual([
      "/api/agent/status",
    ]);
  });

  it("still shows the controls of the brief when the agent is not connected", async () => {
    stubFetch({ status: notConnected });
    open();
    await screen.findByText(labels.connection.notConnectedTitle);

    expect(screen.getByRole("radiogroup", { name: "Style" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "No limit" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Requirements" })).toBeInTheDocument();
  });

  it("says so, and offers to check again, when the status cannot be read", async () => {
    stubFetch({ status: "fail" });
    open();

    expect(await screen.findByText(labels.connection.unreachableTitle)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();

    stubFetch({ status: notConnected });
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByText(labels.connection.notConnectedTitle)).toBeInTheDocument();
  });

  it("shows a “Sign in to use this tool” panel to a signed-out visitor, with the way back to this tool", async () => {
    const { fetchMock } = stubFetch({ status: { account: "signed-out", designs: null } });
    open("wall-texture");

    expect(await screen.findByText("Sign in to use this tool")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/en/sign-in?returnTo=%2Fen%2Ftools%2Fwall-texture",
    );
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/en/sign-up?returnTo=%2Fen%2Ftools%2Fwall-texture",
    );
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
    expect(screen.queryByLabelText("Add a room photo")).toBeNull();
    expect(screen.queryByText(labels.connection.notConnectedTitle)).toBeNull();
    // Nothing but the status was asked of the server.
    expect(fetchMock.mock.calls.filter(([url]) => String(url).startsWith("/api/agent/"))).toHaveLength(1);
  });

  it("keeps the page readable for a signed-out visitor: the first message and the brief are there", async () => {
    stubFetch({ status: { account: "signed-out", designs: null } });
    open();
    await screen.findByText("Sign in to use this tool");

    expect(screen.getByText(getTool("interior-design")!.brief.firstMessage)).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Style" })).toBeInTheDocument();
  });

  it("has no access-code field, in any state", async () => {
    for (const status of [{}, notConnected, { account: "signed-out" }, { account: "quota" }] as Standing[]) {
      stubFetch({ status });
      const view = open();
      await waitFor(() => expect(screen.queryByText(labels.connection.checking)).toBeNull());
      expect(screen.queryByLabelText(/access code/i)).toBeNull();
      expect(view.container.querySelector('input[type="password"]')).toBeNull();
      expect(view.container.textContent).not.toMatch(/access code/i);
      view.unmount();
    }
  });

  it("asks a user whose email is not confirmed to confirm it", async () => {
    stubFetch({ status: { account: "unconfirmed", designs: null } });
    open();

    expect(await screen.findByText(labels.account.unconfirmedTitle)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: labels.account.toAccount })).toHaveAttribute("href", "/en/account");
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  it("says that sign-in is not set up when this copy of the site has none", async () => {
    stubFetch({ status: { connected: false, account: "not-configured", designs: null } });
    open();

    expect(await screen.findByText(labels.account.notConfiguredTitle)).toBeInTheDocument();
    expect(screen.queryByText(labels.connection.notConnectedTitle)).toBeNull();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  it("goes straight to the composer for a signed-in user and shows the free designs that are left", async () => {
    stubFetch({ status: { designs: { used: 1, limit: 3 } } });
    await openReady();

    expect(screen.getByLabelText("Add a room photo")).toBeInTheDocument();
    expect(screen.getByTestId("designs-left")).toHaveTextContent("2 of 3 free designs left this month");
    expect(screen.queryByText("Sign in to use this tool")).toBeNull();
  });

  it("shows no allowance to a user who has none, such as an admin", async () => {
    stubFetch({ status: { designs: null } });
    await openReady();

    expect(screen.queryByTestId("designs-left")).toBeNull();
  });

  it("shows the quota notice instead of the composer when the month's free designs are used up", async () => {
    const { fetchMock } = stubFetch({ status: { account: "quota", designs: { used: 3, limit: 3 } } });
    open();

    expect(await screen.findByText(labels.account.quotaTitle)).toBeInTheDocument();
    expect(screen.getByText(/The free allowance is 3 designs in a calendar month/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "3 of 3 designs made this month" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: labels.account.myDesigns })).toHaveAttribute(
      "href",
      "/en/account/designs",
    );
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
    expect(screen.queryByLabelText("Add a room photo")).toBeNull();
    expect(fetchMock.mock.calls.filter(([url]) => String(url).startsWith("/api/agent/"))).toHaveLength(1);
  });

  it("says the tools are paused for today, without any figure", async () => {
    stubFetch({ status: { account: "paused", designs: { used: 0, limit: 3 } } });
    const view = open();

    expect(await screen.findByText(labels.account.pausedTitle)).toBeInTheDocument();
    const notice = view.container.querySelector('[data-gate="paused"]');
    expect(notice?.textContent).not.toMatch(/\d|\$|cost|spend/i);
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  it("says the tools cannot be used right now when usage cannot be read, and offers to check again", async () => {
    stubFetch({ status: { account: "unavailable", designs: null } });
    open();

    expect(await screen.findByText(labels.account.unavailableTitle)).toBeInTheDocument();

    stubFetch();
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByRole("textbox", { name: "Message" })).toBeInTheDocument();
  });

  it("offers a reference picture only for a tool that accepts one", async () => {
    stubFetch();
    const view = await openReady("style-transfer");
    expect(screen.getByLabelText("Add a reference picture")).toBeInTheDocument();
    view.unmount();

    await openReady("wall-texture");
    expect(screen.queryByLabelText("Add a reference picture")).toBeNull();
  });
});

describe("Workspace: sending", () => {
  it("posts the turns, the settings and the attachments to the tool's endpoint, with the session cookie and no access code", async () => {
    const { calls } = stubFetch();
    await openReady();

    say("Make it calmer.");

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url).toBe("/api/agent/interior-design");
    expect(calls[0].headers.has("x-access-code")).toBe(false);
    expect(calls[0].init?.credentials).toBe("same-origin");
    expect(calls[0].headers.get("content-type")).toBe("application/json");
    expect(calls[0].body).toEqual({
      locale: "en",
      settings: {
        market: "GB",
        roomType: null,
        style: null,
        budget: { max: null },
        requirements: "",
      },
      turns: [
        { role: "assistant", text: getTool("interior-design")!.brief.firstMessage },
        { role: "user", text: "Make it calmer." },
      ],
      attachments: { photoUrl: null, photoSize: null, referenceUrl: null },
    });
    expect(agentRequestSchema.safeParse(calls[0].body).success).toBe(true);
  });

  it("starts a German page with the German market, which can still be changed to the UK", async () => {
    const { calls } = stubFetch();
    const german = getDictionary("de").tools.workspace;
    render(<Workspace tool={getTool("interior-design")!} locale="de" labels={german} />);
    const message = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: german.composer.label });

    expect(screen.getByRole("radio", { name: "Deutschland" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Vereinigtes Königreich" }));
    fireEvent.change(message, { target: { value: "Los." } });
    fireEvent.keyDown(message, { key: "Enter" });

    await waitFor(() => expect(calls).toHaveLength(1));
    // The page's language goes with the message, and the market chosen beside it.
    expect(calls[0].body).toMatchObject({ locale: "de", settings: { market: "GB" } });
  });

  it("starts in the market of the visitor's country, whatever the page's language", async () => {
    const { calls, fetchMock } = stubFetch({ region: { country: "DE", market: "DE", served: true } });
    await openReady();

    await waitFor(() => expect(screen.getByRole("radio", { name: "Germany" })).toBeChecked());
    expect(fetchMock).toHaveBeenCalledWith("/api/region?locale=en", expect.anything());
    expect(screen.queryByText(/may not deliver/)).not.toBeInTheDocument();
    say("Go.");
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toMatchObject({ settings: { market: "DE" } });
  });

  it("tells a visitor from a country without a market that the shops may not deliver there", async () => {
    stubFetch({ region: { country: "BG", market: "GB", served: false } });
    await openReady();

    expect(await screen.findByText(/The shops in this market may not deliver to Bulgaria/)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "United Kingdom" })).toBeChecked();
  });

  it("keeps a market the visitor chose before their country was known", async () => {
    let answer: (region: RegionAnswer) => void = () => {};
    const region = new Promise<RegionAnswer>((resolve) => (answer = resolve));
    const { calls } = stubFetch({ region });
    await openReady();

    fireEvent.click(screen.getByRole("radio", { name: "Germany" }));
    answer({ country: "GB", market: "GB", served: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByRole("radio", { name: "Germany" })).toBeChecked();
    say("Go.");
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toMatchObject({ settings: { market: "DE" } });
  });

  it("remembers a market the visitor chose, for their next visit", async () => {
    stubFetch({ region: { country: "GB", market: "GB", served: true } });
    await openReady();

    fireEvent.click(screen.getByRole("radio", { name: "Germany" }));

    expect(localStorage.getItem("rl-market")).toBe("DE");
  });

  it("starts in the market the visitor chose last time, over their country", async () => {
    localStorage.setItem("rl-market", "DE");
    const { calls } = stubFetch({ region: { country: "GB", market: "GB", served: true } });
    await openReady();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByRole("radio", { name: "Germany" })).toBeChecked();
    say("Go.");
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toMatchObject({ settings: { market: "DE" } });
  });

  it("stores nothing when the market only follows the visitor's country", async () => {
    stubFetch({ region: { country: "DE", market: "DE", served: true } });
    await openReady();

    await waitFor(() => expect(screen.getByRole("radio", { name: "Germany" })).toBeChecked());
    expect(localStorage.getItem("rl-market")).toBeNull();
  });

  it("does not block sending when no photo has been uploaded", async () => {
    const { calls } = stubFetch();
    await openReady();

    expect(screen.getByText(labels.attachments.noPhoto)).toBeInTheDocument();
    fireEvent.change(box(), { target: { value: "Hello" } });
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(calls).toHaveLength(1));
  });

  it("sends the current values of the controls with the message", async () => {
    const { calls } = stubFetch();
    await openReady();

    fireEvent.click(screen.getByRole("radio", { name: "Germany" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Room type" }), { target: { value: "Bedroom" } });
    fireEvent.click(screen.getByRole("radio", { name: "Japandi" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Budget in €" }), { target: { value: "1500" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Requirements" }), { target: { value: "Two cats." } });
    say("Go.");

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toMatchObject({
      settings: {
        market: "DE",
        roomType: "Bedroom",
        style: "japandi",
        budget: { max: 1500 },
        requirements: "Two cats.",
      },
    });
    expect(agentRequestSchema.safeParse(calls[0].body).success).toBe(true);
  });

  it("sends the uploaded photo and its size, and the reference picture, as attachments", async () => {
    const { calls } = stubFetch();
    await openReady("style-transfer");

    await pick("Add a room photo");
    expect(FakeXhr.last.url).toBe("/api/upload");
    expect(FakeXhr.last.headers["x-access-code"]).toBeUndefined();
    await act(async () => FakeXhr.last.respond(200, { url: PHOTO_URL, width: 4032, height: 3024 }));
    await pick("Add a reference picture", imageFile("look.png", "image/png"));
    await act(async () =>
      FakeXhr.last.respond(200, { url: "https://v3.fal.media/files/b/look.png", width: 800, height: 600 }),
    );
    say("Like the reference.");

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toMatchObject({
      attachments: {
        photoUrl: PHOTO_URL,
        photoSize: { width: 4032, height: 3024 },
        referenceUrl: "https://v3.fal.media/files/b/look.png",
      },
    });
    expect(agentRequestSchema.safeParse(calls[0].body).success).toBe(true);
  });

  it("shows the user's message at once and the reply as it streams, piece by piece", async () => {
    const stream = controlledStream();
    stubFetch({ agent: () => stream.response });
    await openReady();

    say("Make it calmer.");
    expect(screen.getByText("Make it calmer.").closest("[data-role]")).toHaveAttribute("data-role", "user");

    act(() => stream.send({ type: "text", text: "Here " }));
    expect(await screen.findByText("Here")).toBeInTheDocument();
    act(() => stream.send({ type: "text", text: "you go." }));
    expect(await screen.findByText("Here you go.")).toBeInTheDocument();
    expect(lastReply()).toHaveAttribute("data-streaming", "true");

    act(() => {
      stream.send({ type: "done" });
      stream.close();
    });
    await waitFor(() => expect(lastReply()).toHaveAttribute("data-streaming", "false"));
  });

  it("renders text, status, render and error events in the order they arrive", async () => {
    const stream = controlledStream();
    stubFetch({ agent: () => stream.response });
    await openReady();
    say("Furnish it.");

    act(() => stream.send({ type: "text", text: "I will look for pieces." }));
    await screen.findByText("I will look for pieces.");
    expect(partsOf(lastReply())).toEqual(["text"]);

    act(() => stream.send({ type: "status", message: "Rendering the room" }));
    const status = (await within(lastReply()).findByText("Rendering the room")).closest("[data-part]")!;
    expect(status).toHaveAttribute("data-active", "true");
    expect(partsOf(lastReply())).toEqual(["text", "status"]);

    act(() => stream.send(renderEvent));
    await screen.findByRole("img", { name: "The room after AI Interior Design" });
    expect(partsOf(lastReply())).toEqual(["text", "status", "render"]);
    expect(status).toHaveAttribute("data-active", "false");

    act(() => stream.send({ type: "text", text: "Done: a navy sofa and two tables." }));
    await screen.findByText("Done: a navy sofa and two tables.");
    act(() => stream.send({ type: "error", message: "The agent's reply was cut off before it finished. Please try again." }));
    await screen.findByText("The agent's reply was cut off before it finished. Please try again.");
    expect(partsOf(lastReply())).toEqual(["text", "status", "render", "text", "error"]);

    act(() => {
      stream.send({ type: "done" });
      stream.close();
    });
    await waitFor(() => expect(box()).toBeEnabled());
    expect(partsOf(lastReply())).toEqual(["text", "status", "render", "text", "error"]);
  });

  it("shows a render as a picture from this site with an illustrative shopping list and its total", async () => {
    stubFetch({ agent: () => streamResponse([renderEvent, { type: "done" }]) });
    await openReady();
    say("Furnish it.");

    const picture = await screen.findByRole("img", { name: "The room after AI Interior Design" });
    expect(picture).toHaveAttribute("src", `/api/media?url=${encodeURIComponent(RENDER_URL)}`);
    const list = screen.getByRole("list", { name: "Shopping list" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(within(row).getByText("Illustrative")).toBeInTheDocument();
    }
    expect(within(rows[1]).getByText("× 2")).toBeInTheDocument();
    expect(screen.getByTestId("render-total")).toHaveTextContent("£1,077");
    expect(screen.getByText(labels.result.note)).toBeInTheDocument();
    for (const img of screen.getAllByRole("img")) {
      expect(img.getAttribute("src")).not.toMatch(/^https?:/);
    }
  });

  it("links a render to the saved design in the user's history, and counts one free design as used", async () => {
    const designId = "99999999-9999-4999-8999-999999999999";
    stubFetch({
      status: { designs: { used: 1, limit: 3 } },
      agent: () => streamResponse([{ ...renderEvent, designId } as AgentEvent, { type: "done" }]),
    });
    await openReady();
    expect(screen.getByTestId("designs-left")).toHaveTextContent("2 of 3 free designs left this month");

    say("Furnish it.");

    const saved = await screen.findByRole("link", { name: "Saved to My designs" });
    expect(saved).toHaveAttribute("href", `/en/account/designs/${designId}`);
    expect(screen.getByTestId("designs-left")).toHaveTextContent("1 of 3 free designs left this month");
  });

  it("shows no link to a saved design when the render was not saved", async () => {
    stubFetch({ agent: () => streamResponse([renderEvent, { type: "done" }]) });
    await openReady();

    say("Furnish it.");

    await screen.findByRole("img", { name: "The room after AI Interior Design" });
    expect(screen.queryByRole("link", { name: "Saved to My designs" })).toBeNull();
  });

  it("offers before and after for a render when a photo was uploaded", async () => {
    stubFetch({ agent: () => streamResponse([renderEvent, { type: "done" }]) });
    await openReady();
    await pick("Add a room photo");
    await act(async () => FakeXhr.last.respond(200, { url: PHOTO_URL, width: 4032, height: 3024 }));
    say("Furnish it.");

    await screen.findByRole("img", { name: "The room after AI Interior Design" });
    fireEvent.click(screen.getByRole("button", { name: "Before" }));

    expect(screen.getByRole("img", { name: "Your photo of the room" })).toHaveAttribute(
      "src",
      `/api/media?url=${encodeURIComponent(PHOTO_URL)}`,
    );
  });

  it("disables the composer while a reply is streaming and enables it afterwards", async () => {
    const stream = controlledStream();
    const { calls } = stubFetch({ agent: () => stream.response });
    await openReady();

    say("Make it calmer.");

    await waitFor(() => expect(box()).toBeDisabled());
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    expect(screen.getByRole("button", { name: "Stop the reply" })).toBeInTheDocument();
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(calls).toHaveLength(1);

    act(() => {
      stream.send({ type: "text", text: "Done." }, { type: "done" });
      stream.close();
    });

    await waitFor(() => expect(box()).toBeEnabled());
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop the reply" })).toBeNull();
  });

  it("stops a reply on request and says that it was stopped", async () => {
    const stream = controlledStream();
    const { fetchMock } = stubFetch({ agent: () => stream.response });
    await openReady();
    say("Make it calmer.");
    act(() => stream.send({ type: "text", text: "Let me" }));
    await screen.findByText("Let me");
    const signal = fetchMock.mock.calls.at(-1)?.[1]?.signal;

    fireEvent.click(screen.getByRole("button", { name: "Stop the reply" }));

    expect(signal?.aborted).toBe(true);
    await waitFor(() => expect(box()).toBeEnabled());
    expect(screen.getByText("Let me")).toBeInTheDocument();
    expect(screen.getByText(labels.errors.stopped)).toBeInTheDocument();
  });

  it("sends the earlier turns, with the agent's replies, along with the next message", async () => {
    const { calls } = stubFetch({
      agent: () => streamResponse([{ type: "text", text: "Which room is it?" }, { type: "done" }]),
    });
    await openReady();

    say("Make it calmer.");
    await screen.findByText("Which room is it?");
    await waitFor(() => expect(box()).toBeEnabled());
    say("The living room.");

    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1].body).toMatchObject({
      turns: [
        { role: "assistant", text: getTool("interior-design")!.brief.firstMessage },
        { role: "user", text: "Make it calmer." },
        { role: "assistant", text: "Which room is it?" },
        { role: "user", text: "The living room." },
      ],
    });
  });

  it("tells the agent, with the next message, which products the last picture placed", async () => {
    const { calls } = stubFetch({
      agent: () => streamResponse([renderEvent, { type: "text", text: "A navy sofa and two tables." }, { type: "done" }]),
    });
    await openReady();

    say("Furnish it.");
    await screen.findByText("A navy sofa and two tables.");
    await waitFor(() => expect(box()).toBeEnabled());
    say("Swap the sofa.");

    await waitFor(() => expect(calls).toHaveLength(2));
    const turns = (calls[1].body as { turns: { role: string; text: string }[] }).turns;
    expect(turns[2]).toEqual({ role: "assistant", text: "A navy sofa and two tables." });
    expect(turns[3].role).toBe("user");
    expect(turns[3].text.startsWith("Swap the sofa.")).toBe(true);
    expect(turns[3].text).toContain("navy-velvet-sofa-gb × 1");
    expect(turns[3].text).toContain("oak-bedside-table-gb × 2");
    // What the user sees is what they typed.
    expect(screen.getByText("Swap the sofa.")).toBeInTheDocument();
    expect(agentRequestSchema.safeParse(calls[1].body).success).toBe(true);
  });

  it("never sends more turns or longer turns than the server accepts", async () => {
    const { calls } = stubFetch({
      agent: () => streamResponse([{ type: "text", text: "y".repeat(5000) }, { type: "done" }]),
    });
    await openReady();

    for (let round = 0; round < 22; round += 1) {
      say(`Message ${round}`);
      await waitFor(() => expect(calls).toHaveLength(round + 1));
      await waitFor(() => expect(box()).toBeEnabled());
    }

    const last = calls.at(-1)!.body as { turns: { role: string; text: string }[] };
    expect(last.turns.length).toBeLessThanOrEqual(40);
    expect(last.turns.at(-1)).toEqual({ role: "user", text: "Message 21" });
    expect(agentRequestSchema.safeParse(calls.at(-1)!.body).success).toBe(true);
  });

  it("announces the finished reply through a live region", async () => {
    stubFetch({
      agent: () => streamResponse([{ type: "text", text: "Which room " }, { type: "text", text: "is it?" }, { type: "done" }]),
    });
    await openReady();
    const live = document.querySelector('[aria-live="polite"][data-announcer]')!;
    expect(live).not.toBeNull();

    say("Make it calmer.");

    await waitFor(() => expect(live).toHaveTextContent("Agent: Which room is it?"));
  });
});

describe("Workspace: budget and variations", () => {
  it("measures the picture's pieces against the budget the message was sent with", async () => {
    stubFetch({ agent: () => streamResponse([renderEvent, { type: "done" }]) });
    await openReady();
    fireEvent.change(screen.getByRole("textbox", { name: "Budget in £" }), { target: { value: "1500" } });
    say("Go.");

    expect(await screen.findByTestId("render-budget")).toHaveTextContent("Within your budget of £1,500 · £423 left");
    // Changing the budget afterwards does not change what that picture was measured against.
    fireEvent.change(screen.getByRole("textbox", { name: "Budget in £" }), { target: { value: "900" } });
    expect(screen.getByTestId("render-budget")).toHaveTextContent("£1,500");
  });

  it("asks for a variation of the latest picture with the same brief", async () => {
    const { calls } = stubFetch({ agent: () => streamResponse([renderEvent, { type: "done" }]) });
    await openReady();
    say("Go.");
    const variation = await screen.findByRole("button", { name: labels.result.variation });

    fireEvent.click(variation);

    await waitFor(() => expect(calls).toHaveLength(2));
    const turns = (calls[1].body as { turns: { role: string; text: string }[] }).turns;
    expect(turns.at(-1)?.role).toBe("user");
    expect(turns.at(-1)?.text).toContain(labels.result.variationPrompt);
    // Only the latest picture offers one.
    await waitFor(() => expect(screen.getAllByRole("button", { name: labels.result.variation })).toHaveLength(1));
  });
});

describe("Workspace: when a request fails", () => {
  it("shows the sign-in panel when the server says the visitor is no longer signed in, and keeps the conversation", async () => {
    stubFetch({ agent: () => jsonResponse(401, { error: "Sign in to use the tools.", reason: "signed-out" }) });
    await openReady();

    say("Make it calmer.");

    expect(await screen.findByText("Sign in to use this tool")).toBeInTheDocument();
    expect(screen.getByText("Make it calmer.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
    // The refusal is not shown as a reply.
    expect(document.querySelectorAll('[data-part="error"]')).toHaveLength(0);
  });

  it("shows the quota notice when the server refuses a message because the free designs are used up", async () => {
    stubFetch({
      agent: () => jsonResponse(429, { error: "You have used this month's free designs.", reason: "quota" }),
    });
    await openReady();

    say("One more, please.");

    expect(await screen.findByText(labels.account.quotaTitle)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
    expect(screen.getByText("One more, please.")).toBeInTheDocument();
  });

  it("shows the paused notice when the server says the tools are paused for today", async () => {
    stubFetch({ agent: () => jsonResponse(503, { error: "The tools are paused for today.", reason: "paused" }) });
    await openReady();

    say("Make it calmer.");

    expect(await screen.findByText(labels.account.pausedTitle)).toBeInTheDocument();
    expect(screen.queryByText(labels.connection.notConnectedTitle)).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  it("says why no picture was made when a limit stops a render mid-conversation, and closes the message box", async () => {
    stubFetch({
      agent: () =>
        streamResponse([
          { type: "limit", reason: "quota", message: "You have used this month's free designs, so no new picture was made." },
          { type: "done" },
        ]),
    });
    await openReady();

    say("Render it again in blue.");

    expect(await screen.findByText(labels.account.quotaTitle)).toBeInTheDocument();
    expect(partsOf(lastReply())).toEqual(["notice"]);
    expect(lastReply()).toHaveTextContent("so no new picture was made");
    // There is nothing to try again.
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  it("shows the not-connected notice when the server says the agent is not connected", async () => {
    stubFetch({
      agent: () => jsonResponse(503, { error: "The agent is not connected.", reason: "not-connected" }),
    });
    await openReady();

    say("Make it calmer.");

    expect(await screen.findByText(labels.connection.notConnectedTitle)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  it("shows a refusal as a notice from the agent's side, with the server's message and a retry", async () => {
    const { calls, setAgent } = stubFetch({
      agent: () => jsonResponse(400, { error: "The request is not valid. turns: must end with a message from the user" }),
    });
    await openReady();

    say("Make it calmer.");

    const notice = (await within(log()).findByText(/The request is not valid\./)).closest("[data-part]")!;
    expect(notice).toHaveAttribute("data-part", "error");
    expect(notice.closest("[data-role]")).toHaveAttribute("data-role", "assistant");
    await waitFor(() => expect(box()).toBeEnabled());

    setAgent(() => streamResponse([{ type: "text", text: "Now it works." }, { type: "done" }]));
    fireEvent.click(within(notice as HTMLElement).getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Now it works.")).toBeInTheDocument();
    expect(within(log()).queryByText(/The request is not valid\./)).toBeNull();
    expect(calls).toHaveLength(2);
    expect(calls[1].body).toEqual(calls[0].body);
    expect(screen.getAllByText("Make it calmer.")).toHaveLength(1);
  });

  it("shows an error event from the stream with a retry that asks again", async () => {
    const { calls, setAgent } = stubFetch({
      agent: () =>
        streamResponse([
          { type: "error", message: "The agent could not reply. Please try again in a moment." },
          { type: "done" },
        ]),
    });
    await openReady();
    say("Make it calmer.");
    await screen.findByText("The agent could not reply. Please try again in a moment.");
    await waitFor(() => expect(box()).toBeEnabled());

    setAgent(() => streamResponse([{ type: "text", text: "Here you go." }, { type: "done" }]));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Here you go.")).toBeInTheDocument();
    expect(calls).toHaveLength(2);
    expect(calls[1].body).toEqual(calls[0].body);
  });

  it("says that the server could not be reached when the request fails, with a retry", async () => {
    stubFetch({
      agent: () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await openReady();

    say("Make it calmer.");

    expect(await screen.findByText(labels.errors.network)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    await waitFor(() => expect(box()).toBeEnabled());
  });

  it("says that the connection was lost when the stream ends without finishing", async () => {
    const stream = controlledStream();
    stubFetch({ agent: () => stream.response });
    await openReady();
    say("Make it calmer.");

    act(() => {
      stream.send({ type: "text", text: "Half a rep" });
      stream.close();
    });

    expect(await screen.findByText(labels.errors.interrupted)).toBeInTheDocument();
    expect(screen.getByText("Half a rep")).toBeInTheDocument();
    await waitFor(() => expect(box()).toBeEnabled());
  });

  it("does not show a stack trace or a raw error for a refusal that is not JSON", async () => {
    stubFetch({ agent: () => new Response("<html>502 Bad Gateway</html>", { status: 502 }) });
    await openReady();

    say("Make it calmer.");

    expect(await screen.findByText(labels.errors.refused)).toBeInTheDocument();
    expect(screen.queryByText(/Bad Gateway/)).toBeNull();
  });
});

describe("Workspace: uploads", () => {
  it("shows progress, then a thumbnail with a remove button", async () => {
    stubFetch();
    await openReady();

    await pick("Add a room photo");
    await act(async () => FakeXhr.last.progress(1024, 2048));
    expect(screen.getByText("Uploading, 50%")).toBeInTheDocument();

    await act(async () => FakeXhr.last.respond(200, { url: PHOTO_URL, width: 4032, height: 3024 }));

    expect(screen.getByRole("img", { name: "Room photo" })).toHaveAttribute(
      "src",
      `/api/media?url=${encodeURIComponent(PHOTO_URL)}`,
    );
    expect(screen.queryByText(labels.attachments.noPhoto)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove the room photo" }));
    expect(screen.queryByRole("img", { name: "Room photo" })).toBeNull();
    expect(screen.getByLabelText("Add a room photo")).toBeInTheDocument();
  });

  it("uses the browser's own preview of the file where it can, and frees it on leaving", async () => {
    vi.mocked(URL.createObjectURL).mockReturnValue("blob:local-preview");
    stubFetch();
    const view = await openReady();

    fireEvent.change(screen.getByLabelText("Add a room photo"), { target: { files: [imageFile()] } });

    // The preview is there at once, before the picture is made ready and sent.
    expect(screen.getByRole("img", { name: "Room photo" })).toHaveAttribute("src", "blob:local-preview");
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    await act(async () => FakeXhr.last.respond(200, { url: PHOTO_URL, width: 4032, height: 3024 }));
    expect(screen.getByRole("img", { name: "Room photo" })).toHaveAttribute("src", "blob:local-preview");

    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:local-preview");
  });

  it("holds messages back while a picture is uploading", async () => {
    const { calls } = stubFetch();
    await openReady();

    fireEvent.change(screen.getByLabelText("Add a room photo"), { target: { files: [imageFile()] } });
    // Already while the picture is made ready, before any of it is sent.
    expect(FakeXhr.instances).toHaveLength(0);
    say("Furnish it.");

    expect(calls).toHaveLength(0);
    expect(screen.getByText(labels.attachments.waiting)).toBeInTheDocument();
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    expect(calls).toHaveLength(0);

    await act(async () => FakeXhr.last.respond(200, { url: PHOTO_URL, width: 4032, height: 3024 }));
    expect(screen.queryByText(labels.attachments.waiting)).toBeNull();
    fireEvent.keyDown(box(), { key: "Enter" });
    await waitFor(() => expect(calls).toHaveLength(1));
  });

  it("shows the server's message when a file is refused", async () => {
    stubFetch();
    await openReady();

    await pick("Add a room photo", imageFile("scan.jpg"));
    await act(async () =>
      FakeXhr.last.respond(400, {
        error: "The file is not an image we can use. Upload a JPEG, PNG or WebP image.",
      }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "The file is not an image we can use. Upload a JPEG, PNG or WebP image.",
    );
  });

  it("puts the server's English reason in German words on a German page", async () => {
    stubFetch();
    const german = getDictionary("de").tools.workspace;
    render(<Workspace tool={getTool("interior-design")!} locale="de" labels={german} />);
    await screen.findByRole("textbox", { name: german.composer.label });

    await pick(german.attachments.addPhoto, imageFile("scan.jpg"));
    await act(async () => FakeXhr.last.respond(400, { error: "The file is not an image we can use." }));

    expect(screen.getByRole("alert")).toHaveTextContent(german.attachments.failed);
  });

  it("uploads the picture made ready in the browser, not the file that was chosen", async () => {
    // A phone photo of 12 MB: far more than a request body may hold.
    const { jpeg, encodes, createImageBitmap } = stubImageBrowser({ width: 4000, height: 3000 });
    const original = imageFile("IMG_0001.jpg", "image/jpeg", 12 * 1024 * 1024);
    stubFetch();
    await openReady();

    await pick("Add a room photo", original);

    // Decoded as the photo is meant to be seen, drawn at 2048 px on the long
    // side and encoded as a JPEG at quality 0.9.
    expect(createImageBitmap).toHaveBeenCalledExactlyOnceWith(original, {
      imageOrientation: "from-image",
    });
    expect(encodes).toEqual([{ width: 2048, height: 1536, type: "image/jpeg", quality: 0.9 }]);

    const sent = FakeXhr.last.body?.get("file");
    expect(sent).toBeInstanceOf(File);
    expect(sent).not.toBe(original);
    expect((sent as File).type).toBe("image/jpeg");
    expect((sent as File).size).toBe(jpeg.size);
    expect((sent as File).size).toBeLessThan(original.size);
    expect(new Uint8Array(await (sent as File).arrayBuffer())).toEqual(
      new Uint8Array(await jpeg.arrayBuffer()),
    );
  });

  it("prepares a reference picture in the same way", async () => {
    const { jpeg } = stubImageBrowser();
    const original = imageFile("look.png", "image/png", 6 * 1024 * 1024);
    stubFetch();
    await openReady("style-transfer");

    await pick("Add a reference picture", original);

    const sent = FakeXhr.last.body?.get("file") as File;
    expect(sent).not.toBe(original);
    expect(sent.type).toBe("image/jpeg");
    expect(sent.size).toBe(jpeg.size);
  });

  it("prepares a dropped photo in the same way", async () => {
    const { jpeg } = stubImageBrowser();
    const original = imageFile("IMG_0002.jpg", "image/jpeg", 8 * 1024 * 1024);
    stubFetch();
    await openReady();

    fireEvent.drop(screen.getByText(labels.attachments.dropTitle).closest(".ws-drop-area")!, {
      dataTransfer: { files: [original] },
    });
    await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));

    const sent = FakeXhr.last.body?.get("file") as File;
    expect(sent).not.toBe(original);
    expect(sent.size).toBe(jpeg.size);
  });

  it("says so, and uploads nothing, when the picture is over 4 MB even after it was made smaller", async () => {
    const { encodes } = stubImageBrowser({ jpegBytes: 4 * 1024 * 1024 + 1 });
    stubFetch();
    await openReady();

    fireEvent.change(screen.getByLabelText("Add a room photo"), { target: { files: [imageFile()] } });

    expect(await screen.findByRole("alert")).toHaveTextContent(labels.attachments.tooLarge);
    expect(encodes.map((encode) => encode.quality)).toEqual([0.9, 0.8, 0.7, 0.6]);
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it("asks for a JPEG or PNG when a HEIC photo cannot be opened by the browser", async () => {
    stubImageBrowser({ decodes: false });
    stubFetch();
    await openReady();

    fireEvent.change(screen.getByLabelText("Add a room photo"), {
      target: { files: [imageFile("IMG_0042.HEIC", "image/heic", 3 * 1024 * 1024)] },
    });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(labels.attachments.heic);
    expect(labels.attachments.heic).toMatch(/HEIC/);
    expect(labels.attachments.heic).toMatch(/JPEG or PNG/);
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it("turns away a file that is plainly not an image without uploading it", async () => {
    const { createImageBitmap } = stubImageBrowser();
    stubFetch();
    await openReady();

    fireEvent.change(screen.getByLabelText("Add a room photo"), {
      target: { files: [imageFile("notes.pdf", "application/pdf")] },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(labels.attachments.notImage);
    expect(createImageBitmap).not.toHaveBeenCalled();
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it("uploads nothing when the picture is removed while it is made ready", async () => {
    stubFetch();
    await openReady();

    fireEvent.change(screen.getByLabelText("Add a room photo"), { target: { files: [imageFile()] } });
    fireEvent.click(screen.getByRole("button", { name: "Remove the room photo" }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(FakeXhr.instances).toHaveLength(0);
    expect(screen.getByLabelText("Add a room photo")).toBeInTheDocument();
  });

  it("uploads again on Try again", async () => {
    stubFetch();
    await openReady();
    await pick("Add a room photo");
    await act(async () => FakeXhr.last.fail());
    expect(screen.getByRole("alert")).toHaveTextContent(labels.attachments.failed);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(FakeXhr.instances).toHaveLength(2));
    await act(async () => FakeXhr.last.respond(200, { url: PHOTO_URL, width: 4032, height: 3024 }));
    expect(screen.getByText("Uploaded")).toBeInTheDocument();
  });

  it("shows the sign-in panel when an upload is refused because the visitor is no longer signed in", async () => {
    stubFetch();
    await openReady();

    await pick("Add a room photo");
    await act(async () =>
      FakeXhr.last.respond(401, { error: "Sign in to use the tools.", reason: "signed-out" }),
    );

    expect(await screen.findByText("Sign in to use this tool")).toBeInTheDocument();
    expect(screen.queryByLabelText("Add a room photo")).toBeNull();
  });
});

describe("Workspace: the brief at a glance", () => {
  it("summarises the current settings above the composer", async () => {
    stubFetch();
    await openReady();
    const summary = screen.getByTestId("brief-summary");
    expect(summary).toHaveTextContent("UK · Any room · No style preference · no budget limit");

    fireEvent.change(screen.getByRole("combobox", { name: "Room type" }), { target: { value: "Living room" } });
    fireEvent.click(screen.getByRole("radio", { name: "Japandi" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Budget in £" }), { target: { value: "2000" } });

    expect(summary).toHaveTextContent("UK · Living room · Japandi · up to £2,000");

    fireEvent.click(screen.getByRole("radio", { name: "Germany" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Requirements" }), { target: { value: "Two cats." } });

    expect(summary).toHaveTextContent("Germany · Living room · Japandi · up to €2,000 · requirements added");
  });

  it("summarises only the controls the tool has", async () => {
    stubFetch();
    await openReady("wall-texture");

    expect(screen.getByTestId("brief-summary")).toHaveTextContent("No requirements yet");
    fireEvent.change(screen.getByRole("textbox", { name: "Requirements" }), { target: { value: "Matt paint." } });
    expect(screen.getByTestId("brief-summary")).toHaveTextContent("Requirements added");
  });

  it("opens and closes the brief with a button, for narrow screens", async () => {
    stubFetch();
    await openReady();
    const region = screen.getByRole("region", { name: "AI Interior Design workspace" });
    const toggle = screen.getByRole("button", { name: labels.brief.show });
    const panel = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(panel).toContainElement(screen.getByRole("radiogroup", { name: "Style" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(region).toHaveAttribute("data-brief-open", "false");

    fireEvent.click(toggle);

    expect(screen.getByRole("button", { name: labels.brief.hide })).toHaveAttribute("aria-expanded", "true");
    expect(region).toHaveAttribute("data-brief-open", "true");
  });
});

describe("Workspace: paid projects", () => {
  const billing = getBillingCopy("en");
  const project = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Complete Home",
    packageCode: "complete",
    designsLeft: 10,
    rooms: ["Kitchen"],
    roomsLeft: 4,
  };

  it("shows no project choice while payments are off", async () => {
    stubFetch();
    await openReady();
    expect(screen.queryByTestId("project-picker")).toBeNull();
  });

  it("sends the chosen project and room with the message", async () => {
    const { calls } = stubFetch({ status: { projects: [project] } });
    await openReady();

    fireEvent.change(screen.getByRole("combobox", { name: billing.picker.label }), { target: { value: project.id } });
    fireEvent.change(screen.getByLabelText(billing.picker.room), { target: { value: "  Bedroom " } });
    say("Make it calmer.");

    await waitFor(() => expect(calls).toHaveLength(1));
    expect((calls[0].body as { project?: unknown }).project).toEqual({ id: project.id, room: "Bedroom" });
    expect(agentRequestSchema.safeParse(calls[0].body).success).toBe(true);
  });

  it("sends no project when a free design is chosen", async () => {
    const { calls } = stubFetch({ status: { projects: [project] } });
    await openReady();

    say("Make it calmer.");

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).not.toHaveProperty("project");
  });

  it("counts a design made for a project against the project, not the free designs", async () => {
    const designId = "99999999-9999-4999-8999-999999999999";
    stubFetch({
      status: { designs: { used: 1, limit: 3 }, projects: [project] },
      agent: () => streamResponse([{ ...renderEvent, designId } as AgentEvent, { type: "done" }]),
    });
    await openReady();
    const select = screen.getByRole("combobox", { name: billing.picker.label });
    fireEvent.change(select, { target: { value: project.id } });
    fireEvent.change(screen.getByLabelText(billing.picker.room), { target: { value: "Bedroom" } });

    say("Furnish it.");

    await screen.findByRole("link", { name: "Saved to My designs" });
    expect(screen.getByTestId("designs-left")).toHaveTextContent("2 of 3 free designs left this month");
    expect(screen.getByRole("option", { name: "Complete Home (9 left)" })).toBeInTheDocument();
    expect(document.querySelectorAll("datalist option")).toHaveLength(2);
  });

  it("keeps the chat usable for free designs when the project runs out mid-conversation", async () => {
    const { fetchMock } = stubFetch({
      status: { designs: { used: 1, limit: 3 }, projects: [project] },
      agent: () =>
        streamResponse([
          { type: "limit", reason: "project-used-up", message: "Your package has no designs left." } as AgentEvent,
          { type: "done" },
        ]),
    });
    await openReady();
    fireEvent.change(screen.getByRole("combobox", { name: billing.picker.label }), { target: { value: project.id } });
    fireEvent.change(screen.getByLabelText(billing.picker.room), { target: { value: "Kitchen" } });

    say("Furnish it.");

    await screen.findByText("Your package has no designs left.");
    expect(box()).toBeInTheDocument();
    // Where the customer stands is read again, and the next design is free.
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => String(url) === "/api/agent/status")).toHaveLength(2),
    );
    expect(screen.getByRole("combobox", { name: billing.picker.label })).toHaveValue("");
  });

  it("shows the server's word and reads the projects again when a project is refused before any reply", async () => {
    const { fetchMock } = stubFetch({
      status: { projects: [project] },
      agent: () => jsonResponse(409, { error: "Your package has no designs left.", reason: "project-used-up" }),
    });
    await openReady();
    fireEvent.change(screen.getByRole("combobox", { name: billing.picker.label }), { target: { value: project.id } });
    fireEvent.change(screen.getByLabelText(billing.picker.room), { target: { value: "Kitchen" } });

    say("Furnish it.");

    await screen.findByText("Your package has no designs left.");
    expect(box()).toBeInTheDocument();
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => String(url) === "/api/agent/status")).toHaveLength(2),
    );
    expect(screen.getByRole("combobox", { name: billing.picker.label })).toHaveValue("");
  });

  it("links the quota notice to the packages while payments are on", async () => {
    stubFetch({ status: { account: "quota", designs: { used: 3, limit: 3 }, projects: [] } });
    open();

    expect(await screen.findByRole("link", { name: billing.orders.toPricing })).toHaveAttribute("href", "/en/pricing");
  });

  it("lets a customer with no free designs left design with a paid project, chosen for them", async () => {
    const { calls } = stubFetch({ status: { account: "quota", designs: { used: 3, limit: 3 }, projects: [project] } });
    open();

    const select = await screen.findByRole("combobox", { name: billing.picker.label });
    expect(select).toHaveValue(project.id);
    expect(screen.queryByText(labels.account.quotaTitle)).toBeNull();
    say("Furnish it.");

    await waitFor(() => expect(calls).toHaveLength(1));
    expect((calls[0].body as { project?: unknown }).project).toEqual({ id: project.id, room: "Kitchen" });
  });

  it("shows the quota notice again when such a customer chooses a free design", async () => {
    stubFetch({ status: { account: "quota", designs: { used: 3, limit: 3 }, projects: [project] } });
    open();

    const select = await screen.findByRole("combobox", { name: billing.picker.label });
    fireEvent.change(select, { target: { value: "" } });

    expect(await screen.findByText(labels.account.quotaTitle)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: billing.picker.label })).toBeInTheDocument();
  });

  it("keeps the quota notice without a packages link while payments are off", async () => {
    stubFetch({ status: { account: "quota", designs: { used: 3, limit: 3 } } });
    open();

    await screen.findByText(labels.account.quotaTitle);
    expect(screen.queryByRole("link", { name: billing.orders.toPricing })).toBeNull();
  });
});
