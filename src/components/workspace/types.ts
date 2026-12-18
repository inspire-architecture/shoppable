import type { AgentEvent, PhotoSize } from "@/agent/events";
import type { Dictionary } from "@/i18n/get-dictionary";

export type WorkspaceLabels = Dictionary["tools"]["workspace"];

export type RenderEvent = Extract<AgentEvent, { type: "render" }>;

/** One thing in a reply, in the order the events arrived. */
export type ReplyPart =
  | { kind: "text"; text: string }
  /** A step the agent announced. `active` while nothing has followed it yet. */
  | { kind: "status"; message: string; active: boolean }
  | {
      kind: "render";
      render: RenderEvent;
      /** The photo the render was made from, as an address this site can show. */
      before: string | null;
      /** The size of that photo; the render keeps its proportions. */
      aspect: PhotoSize | null;
      /** The budget the message was sent with, in major units; null for none. */
      budget: number | null;
    }
  | { kind: "error"; message: string }
  /** Why no picture was made: a limit was reached. There is nothing to try again. */
  | { kind: "notice"; message: string };

export type ChatMessage =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; parts: ReplyPart[]; streaming: boolean };

/** A picture the user attached: the room photo or the reference picture. */
export type AttachmentState = {
  name: string;
  status: "uploading" | "ready" | "error";
  /** The share of the file that has been sent, 0 to 1. */
  progress: number;
  /** The browser's own preview of the file, when it can make one. */
  preview: string | null;
  /** Where the picture is stored, once it is uploaded. */
  url: string | null;
  size: PhotoSize | null;
  error: string | null;
};

export type AttachmentKind = "photo" | "reference";

/** Replaces "{name}" in a label with a value. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}
