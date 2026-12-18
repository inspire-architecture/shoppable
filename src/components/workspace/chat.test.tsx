import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { AttachmentTray, ChatLog, Composer } from "./chat";
import { imageFile } from "./test-helpers";
import type { AttachmentState, ChatMessage } from "./types";

const labels = getDictionary("en").tools.workspace;

const messages: ChatMessage[] = [
  { id: "m0", role: "assistant", parts: [{ kind: "text", text: "Upload a photo of the room." }], streaming: false },
  { id: "m1", role: "user", text: "Make it calmer.\nKeep the rug." },
  {
    id: "m2",
    role: "assistant",
    streaming: false,
    parts: [
      { kind: "text", text: "I will look for a sofa." },
      { kind: "status", message: "Searching the catalogue", active: false },
      { kind: "status", message: "Rendering the room", active: true },
      {
        kind: "render",
        render: {
          type: "render",
          imageUrl: "https://v3.fal.media/files/render.jpg",
          items: [
            { productId: "navy-velvet-sofa-gb", name: "Navy velvet sofa", price: 899, quantity: 1, illustrative: true },
          ],
          total: 899,
          currency: "GBP",
        },
        before: null,
        aspect: null,
        budget: null,
      },
      { kind: "error", message: "The agent could not reply. Please try again in a moment." },
    ],
  },
];

function renderLog(patch: Partial<Parameters<typeof ChatLog>[0]> = {}) {
  const onRetry = vi.fn();
  render(
    <ChatLog
      messages={messages}
      toolName="AI Interior Design"
      locale="en"
      labels={labels}
      canRetry
      onRetry={onRetry}
      onVariation={null}
      {...patch}
    />,
  );
  return { onRetry };
}

describe("ChatLog", () => {
  it("lists the messages in order, each with who wrote it", () => {
    renderLog();

    const items = within(screen.getByRole("list", { name: "Conversation" })).getAllByRole("listitem", {
      hidden: false,
    }).filter((item) => item.hasAttribute("data-role"));
    expect(items.map((item) => item.getAttribute("data-role"))).toEqual(["assistant", "user", "assistant"]);
    expect(within(items[0]).getByText("Agent")).toBeInTheDocument();
    expect(within(items[1]).getByText("You")).toBeInTheDocument();
    expect(within(items[0]).getByText("Upload a photo of the room.")).toBeInTheDocument();
  });

  it("keeps the line breaks of a message", () => {
    renderLog();

    const text = screen.getByText(/Make it calmer\./);
    expect(text.textContent).toBe("Make it calmer.\nKeep the rug.");
    expect(text).toHaveClass("ws-text");
  });

  it("shows the parts of a reply in the order they arrived", () => {
    renderLog();

    const reply = document.querySelector('[data-role="assistant"]:last-child')!;
    expect([...reply.querySelectorAll("[data-part]")].map((part) => part.getAttribute("data-part"))).toEqual([
      "text",
      "status",
      "status",
      "render",
      "error",
    ]);
    expect(within(reply as HTMLElement).getByText("Searching the catalogue")).toBeInTheDocument();
    expect(within(reply as HTMLElement).getByRole("img", { name: "The room after AI Interior Design" })).toBeInTheDocument();
    expect(within(reply as HTMLElement).getByTestId("render-total")).toHaveTextContent("£899");
  });

  it("drops the paragraph break a piece of text starts with after a step, and an empty piece", () => {
    renderLog({
      messages: [
        {
          id: "a",
          role: "assistant",
          streaming: true,
          parts: [
            { kind: "status", message: "Searching the catalogue", active: false },
            { kind: "text", text: "\n\nThese four fit." },
            { kind: "status", message: "Rendering the room", active: true },
            { kind: "text", text: "\n\n" },
          ],
        },
      ],
    });

    expect(screen.getByText("These four fit.").textContent).toBe("These four fit.");
    expect(document.querySelectorAll('[data-part="text"]')).toHaveLength(1);
  });

  it("marks only the step that is still going as active", () => {
    renderLog();

    expect(screen.getByText("Searching the catalogue").closest("[data-part]")).toHaveAttribute("data-active", "false");
    expect(screen.getByText("Rendering the room").closest("[data-part]")).toHaveAttribute("data-active", "true");
  });

  it("shows an error as a notice in the reply, with a button to try again", () => {
    const { onRetry } = renderLog();

    const notice = screen.getByText("The agent could not reply. Please try again in a moment.").closest("[data-part]")!;
    expect(notice).toHaveAttribute("data-part", "error");
    fireEvent.click(within(notice as HTMLElement).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("offers no retry when a retry is not possible", () => {
    renderLog({ canRetry: false });

    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("offers a retry only for the latest reply", () => {
    const failed: ChatMessage = {
      id: "m3",
      role: "assistant",
      streaming: false,
      parts: [{ kind: "error", message: "The connection was lost before the reply finished." }],
    };
    renderLog({ messages: [...messages, { id: "u2", role: "user", text: "Again" }, failed] });

    expect(screen.getAllByRole("button", { name: "Try again" })).toHaveLength(1);
    const latest = screen.getByText("The connection was lost before the reply finished.").closest("[data-part]")!;
    expect(within(latest as HTMLElement).getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("marks a reply that is still being written", () => {
    renderLog({
      messages: [{ id: "a", role: "assistant", streaming: true, parts: [{ kind: "text", text: "Thinking" }] }],
    });

    expect(document.querySelector('[data-role="assistant"]')).toHaveAttribute("data-streaming", "true");
  });
});

function renderComposer(patch: Partial<Parameters<typeof Composer>[0]> = {}) {
  const onSend = vi.fn();
  const onStop = vi.fn();
  render(
    <Composer busy={false} blockedReason={null} onSend={onSend} onStop={onStop} labels={labels.composer} {...patch} />,
  );
  return { onSend, onStop };
}

const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });

describe("Composer", () => {
  it("sends on Enter and empties the box", () => {
    const { onSend } = renderComposer();

    fireEvent.change(box(), { target: { value: "  A calmer room, please.  " } });
    fireEvent.keyDown(box(), { key: "Enter" });

    expect(onSend).toHaveBeenCalledExactlyOnceWith("A calmer room, please.");
    expect(box()).toHaveValue("");
  });

  it("breaks the line on Shift and Enter and does not send", () => {
    const { onSend } = renderComposer();

    fireEvent.change(box(), { target: { value: "First line" } });
    const notPrevented = fireEvent.keyDown(box(), { key: "Enter", shiftKey: true });

    expect(notPrevented).toBe(true);
    expect(onSend).not.toHaveBeenCalled();
    expect(box()).toHaveValue("First line");
  });

  it("does not send while a word is being composed with an input method", () => {
    const { onSend } = renderComposer();

    fireEvent.change(box(), { target: { value: "にほん" } });
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });

    expect(onSend).not.toHaveBeenCalled();
  });

  it("sends with the button", () => {
    const { onSend } = renderComposer();

    fireEvent.change(box(), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(onSend).toHaveBeenCalledExactlyOnceWith("Hello");
  });

  it("sends nothing when the box is empty or holds only spaces", () => {
    const { onSend } = renderComposer();

    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.change(box(), { target: { value: "   \n " } });
    fireEvent.keyDown(box(), { key: "Enter" });

    expect(onSend).not.toHaveBeenCalled();
  });

  it("is disabled while a reply is streaming, and offers to stop it", () => {
    const { onSend, onStop } = renderComposer({ busy: true });

    expect(box()).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Stop the reply" }));

    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onSend).not.toHaveBeenCalled();
  });

  it("holds a message back, and says why, while sending is blocked", () => {
    const { onSend } = renderComposer({ blockedReason: labels.attachments.waiting });

    fireEvent.change(box(), { target: { value: "Hello" } });
    fireEvent.keyDown(box(), { key: "Enter" });

    expect(onSend).not.toHaveBeenCalled();
    expect(box()).toHaveValue("Hello");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(screen.getByText(labels.attachments.waiting)).toBeInTheDocument();
  });

  it("says how to send and how to break a line", () => {
    renderComposer();

    expect(box()).toHaveAccessibleDescription(labels.composer.hint);
  });
});

function renderTray(photo: AttachmentState | null, reference?: AttachmentState | null) {
  const onPick = vi.fn();
  const onRemove = vi.fn();
  const onRetry = vi.fn();
  render(
    <AttachmentTray
      photo={photo}
      reference={reference}
      onPick={onPick}
      onRemove={onRemove}
      onRetry={onRetry}
      labels={labels.attachments}
    />,
  );
  return { onPick, onRemove, onRetry };
}

const ready: AttachmentState = {
  name: "room.jpg",
  status: "ready",
  progress: 1,
  preview: "blob:room-preview",
  url: "https://v3.fal.media/files/room.jpg",
  size: { width: 4032, height: 3024 },
  error: null,
};

describe("AttachmentTray", () => {
  it("offers to add a room photo, and a reference picture only where the tool takes one", () => {
    renderTray(null);
    expect(screen.getByLabelText("Add a room photo")).toHaveAttribute("type", "file");
    expect(screen.queryByLabelText("Add a reference picture")).toBeNull();
  });

  it("offers the reference picture when the tool takes one", () => {
    renderTray(null, null);

    expect(screen.getByLabelText("Add a reference picture")).toHaveAttribute("type", "file");
  });

  it("accepts JPEG, PNG and WebP files", () => {
    renderTray(null);

    expect(screen.getByLabelText("Add a room photo")).toHaveAttribute(
      "accept",
      "image/jpeg,image/png,image/webp",
    );
  });

  it("passes on the file that is chosen", () => {
    const { onPick } = renderTray(null, null);
    const file = imageFile();

    fireEvent.change(screen.getByLabelText("Add a reference picture"), { target: { files: [file] } });

    expect(onPick).toHaveBeenCalledExactlyOnceWith("reference", file);
  });

  it("shows progress while a picture is uploading", () => {
    renderTray({ ...ready, status: "uploading", progress: 0.4, url: null, size: null });

    expect(screen.getByText("Uploading, 40%")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Room photo" });
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByRole("button", { name: "Remove the room photo" })).toBeInTheDocument();
  });

  it("shows a thumbnail and a remove button once a picture is uploaded", () => {
    const { onRemove } = renderTray(ready);

    expect(screen.getByRole("img", { name: "Room photo" })).toHaveAttribute("src", "blob:room-preview");
    expect(screen.getByText("Uploaded")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove the room photo" }));
    expect(onRemove).toHaveBeenCalledExactlyOnceWith("photo");
  });

  it("shows the stored picture through the site's proxy when there is no local preview", () => {
    renderTray({ ...ready, preview: null });

    expect(screen.getByRole("img", { name: "Room photo" })).toHaveAttribute(
      "src",
      `/api/media?url=${encodeURIComponent("https://v3.fal.media/files/room.jpg")}`,
    );
  });

  it("shows why an upload failed and offers to try again or remove it", () => {
    const { onRetry, onRemove } = renderTray({
      ...ready,
      status: "error",
      url: null,
      size: null,
      error: "The file is too large. Upload an image of at most 4 MB.",
    });

    expect(screen.getByRole("alert")).toHaveTextContent("The file is too large. Upload an image of at most 4 MB.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledExactlyOnceWith("photo");
    fireEvent.click(screen.getByRole("button", { name: "Remove the room photo" }));
    expect(onRemove).toHaveBeenCalledExactlyOnceWith("photo");
  });
});
