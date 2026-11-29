/** A control shown beside the chat. A tool lists the ones that apply to it. */
export type ControlId = "market" | "roomType" | "style" | "budget" | "requirements";

/** How a tool produces its result. "planned" tools have no agent yet. */
export type Pipeline = "image-edit" | "planned";

export type ToolGroup =
  | "rooms"
  | "surfaces"
  | "furniture"
  | "presentation"
  | "plans-3d"
  | "outdoor";

export type ToolDefinition = {
  /** kebab-case, unique */
  slug: string;
  name: string;
  /** One line for cards. */
  summary: string;
  group: ToolGroup;
  /** 3 = outdoor, later */
  wave: 1 | 2 | 3;
  /** Wave 1 tools run on "image-edit"; all others are "planned". */
  pipeline: Pipeline;
  /** Whether the tool may place catalogue products. */
  usesCatalog: boolean;
  requiresPhoto: boolean;
  /** Whether the tool takes a second image (a style reference, a product photo). */
  acceptsReference: boolean;
  controls: ControlId[];
  brief: { does: string[]; never: string[]; firstMessage: string };
};

/** The values of the controls. They are sent with every message. */
export type ToolSettings = {
  market: "GB" | "DE";
  roomType: string | null;
  /** A style slug from `styles`. */
  style: string | null;
  /** The most the catalogue products may cost together, in the market's currency. */
  budget: { max: number | null };
  /** Free text, at most 1000 characters. */
  requirements: string;
};
