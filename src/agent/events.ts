// The wire format between the agent endpoint and the workspace. This file has
// no server code in it, so client components may import it.

/** One line of the shopping list shown with a rendered picture. */
export type RenderedItem = {
  productId: string;
  name: string;
  /** The price of one piece, in the currency of the render event. */
  price: number;
  quantity: number;
  illustrative: boolean;
};

/**
 * Why the tools will not make a picture for this user right now: the month's
 * free designs are used up ("quota"), the tools are paused for the day
 * ("paused"), or the count could not be read ("unavailable").
 */
export const LIMIT_REASONS = [
  "quota",
  "paused",
  "unavailable",
  "project-used-up",
  "project-rooms",
  "project-unavailable",
] as const satisfies readonly LimitReason[];

export type LimitReason =
  | "quota"
  | "paused"
  | "unavailable"
  /** The paid project has no designs left. */
  | "project-used-up"
  /** The paid project has no room left for a new room name. */
  | "project-rooms"
  /** The project does not exist, is not the user's, is revoked, or payments are off. */
  | "project-unavailable";

export type AgentEvent =
  /** A piece of the assistant's reply. Pieces are appended in the order they arrive. */
  | { type: "text"; text: string }
  /** What the agent is doing while there is nothing else to show, e.g. "Rendering the room". */
  | { type: "status"; message: string }
  | {
      type: "render";
      imageUrl: string;
      items: RenderedItem[];
      /** The sum of price × quantity over the items. */
      total: number;
      currency: "GBP" | "EUR";
      /** The id of the design in the user's history, when it was saved there. */
      designId?: string;
      /** A free design while payments are on: `imageUrl` is a preview, not the full picture. */
      preview?: true;
    }
  | { type: "error"; message: string }
  /** A picture was not made because of a limit. The reply ends after it. */
  | { type: "limit"; reason: LimitReason; message: string }
  /** Always the last event of a stream. */
  | { type: "done" };

export type ChatTurn = { role: "user" | "assistant"; text: string };

export type PhotoSize = { width: number; height: number };

export type Attachments = {
  /** The room photo, as returned by the upload endpoint. */
  photoUrl: string | null;
  /** The photo's size in pixels, as returned by the upload endpoint. Set whenever photoUrl is. */
  photoSize: PhotoSize | null;
  /** A second picture, for tools that accept a reference. */
  referenceUrl: string | null;
};

/** One event as a server-sent event frame: `data: <JSON>` and a blank line. */
export function encodeAgentEvent(event: AgentEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}
