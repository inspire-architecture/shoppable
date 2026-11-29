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
    }
  | { type: "error"; message: string }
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
