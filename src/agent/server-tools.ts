import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { isLive } from "@/catalog/live";
import { type Catalog, type CatalogQuery, type Product, productCategories } from "@/catalog/types";
import { formatPrice } from "@/lib/format";
import { currencyForMarket } from "@/tools/prompt";
import { styles } from "@/tools/styles";
import type { ToolDefinition, ToolSettings } from "@/tools/types";
import type { AgentEvent, Attachments, LimitReason, RenderedItem } from "./events";
import { describeFailure } from "./log";
import { type ProductImageSource, productImageSource, type StoreProductImage } from "./product-images";
import type { RenderFn } from "./render";

// The two tools the model can call. Both run here, on the server. What the
// model asks for is checked before anything happens: the market always comes
// from the settings, products must exist in the catalogue, and a picture whose
// products cost more than the budget is refused before any image is requested.

export const SEARCH_CATALOG = "search_catalog";
export const RENDER_ROOM = "render_room";

/**
 * The image model takes ten pictures at most: the photo, a reference picture
 * and eight packshots.
 */
export const MAX_PRODUCTS_PER_RENDER = 8;
const MAX_QUANTITY = 20;
const MAX_INSTRUCTION_LENGTH = 2000;

export type ToolCall = { name: string; input: unknown };

/**
 * Asked right before an image is requested, after every other check has
 * passed. Null lets the render go ahead; a reason refuses it, and `message`
 * is what the user is told.
 */
export type BeforeRender = () => Promise<{ reason: LimitReason; message: string } | null>;

/** A picture that was made, as `AfterRender` receives it. */
export type FinishedRender = {
  imageUrl: string;
  /** The room photo the picture was made from. */
  photoUrl: string;
  items: RenderedItem[];
  total: number;
  currency: "GBP" | "EUR";
};

/**
 * Given every finished render before it is shown: the place to record it and
 * to keep it in the user's history. `designId` is the saved design, or null.
 * If it fails, the picture is shown all the same.
 */
export type AfterRender = (render: FinishedRender) => Promise<{
  designId: string | null;
  /** Shown in place of the image service's address, e.g. a preview of a free design. */
  imageUrl?: string;
  /** The picture shown is a preview. */
  preview?: boolean;
}>;

export type ToolContext = {
  tool: ToolDefinition;
  /** The language of the page; the steps the user is shown are written in it. English when left out. */
  locale?: Locale;
  settings: ToolSettings;
  attachments: Attachments;
  catalog: Catalog;
  render: RenderFn;
  /** Puts a catalogue picture kept on this server where the image service can fetch it. */
  storeProductImage: StoreProductImage;
  beforeRender?: BeforeRender;
  afterRender?: AfterRender;
};

/**
 * What goes back to the model as the result of a tool call. `stop` ends the
 * reply instead: the user has been told why, and the model is not called again.
 */
export type ToolResult = { content: string; isError: boolean; stop?: true };

const styleSlugs = styles.map((style) => style.slug);

// The model sometimes sends null for a field it means to leave out.
const searchInput = z.strictObject({
  category: z.enum(productCategories).nullish(),
  maxPrice: z.number().nonnegative().nullish(),
  style: z.enum(styleSlugs).nullish(),
  text: z.string().trim().max(200).nullish(),
});

const renderInput = z.strictObject({
  instruction: z.string().trim().min(1).max(MAX_INSTRUCTION_LENGTH),
  products: z
    .array(
      z.strictObject({
        id: z.string().trim().min(1).max(100),
        quantity: z.number().int().min(1).max(MAX_QUANTITY).nullish(),
      }),
    )
    .nullish(),
});

/** The tool definitions sent to the model for one tool's agent. */
export function toolDefinitions(tool: ToolDefinition): Anthropic.Tool[] {
  const instruction = {
    type: "string",
    description: `What to change in the photo and what must stay exactly as it is, in plain English, at most ${MAX_INSTRUCTION_LENGTH} characters. Describe only the change this tool makes.`,
  };

  if (!tool.usesCatalog) {
    return [
      {
        name: RENDER_ROOM,
        description:
          "Edit the user's room photo and show the result to the user. Call this when you know what the user wants and it is within your job. It fails when no photo has been uploaded.",
        eager_input_streaming: true,
        input_schema: {
          type: "object",
          properties: { instruction },
          required: ["instruction"],
          additionalProperties: false,
        },
      },
    ];
  }

  return [
    {
      name: SEARCH_CATALOG,
      description:
        "Search the product catalogue of the user's market. Call this before you propose or place any product; you may only place products it returned. Results are sorted by price, lowest first, at most 8 per call. Leave out every filter you do not need; with none it returns the cheapest products. If nothing matches, search again with fewer filters.",
      eager_input_streaming: true,
      input_schema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: [...productCategories],
            description: "The kind of product.",
          },
          maxPrice: {
            type: "number",
            description: "The highest price of one piece, in the market's currency.",
          },
          style: {
            type: "string",
            enum: styleSlugs,
            description: "A style the product suits.",
          },
          text: {
            type: "string",
            description:
              "Words that must all appear in the product's name, for example \"oak\" or \"floor lamp\".",
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: RENDER_ROOM,
      description: `Edit the user's room photo and show the result to the user, with a shopping list of the products placed. Call this when you know what the user wants and it is within your job. It fails when no photo has been uploaded, when a product id did not come from search_catalog, and when the products cost more than the budget. At most ${MAX_PRODUCTS_PER_RENDER} different products per picture.`,
      eager_input_streaming: true,
      input_schema: {
        type: "object",
        properties: {
          instruction,
          products: {
            type: "array",
            description:
              "The catalogue products to place in the picture. Leave it out when the change needs none.",
            items: {
              type: "object",
              properties: {
                id: { type: "string", description: "A product id returned by search_catalog." },
                quantity: {
                  type: "integer",
                  description: `How many of this product to place, 1 to ${MAX_QUANTITY}. 1 when left out.`,
                },
              },
              required: ["id"],
              additionalProperties: false,
            },
          },
        },
        required: ["instruction"],
        additionalProperties: false,
      },
    },
  ];
}

function failure(content: string): ToolResult {
  return { content, isError: true };
}

function invalidInput(name: string, error: z.ZodError, expected: string): ToolResult {
  const problems = error.issues
    .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
    .join("; ");
  return failure(`Invalid input for ${name} (${problems}). Expected ${expected}.`);
}

const LIVE_RESULTS = 8;

/**
 * Search of real products: a product the shop reports out of stock is never
 * offered, and a style is asked only of products that state styles (feeds
 * state none, and the filter would otherwise empty every search).
 */
function searchLive(catalog: Catalog, query: CatalogQuery): Product[] {
  const { style, ...rest } = query;
  return catalog
    .search({ ...rest, limit: Number.MAX_SAFE_INTEGER })
    .filter((product) => product.availability !== "out-of-stock")
    .filter((product) => style === undefined || product.styles.length === 0 || product.styles.includes(style))
    .slice(0, LIVE_RESULTS);
}

/** What a shop reported about a real product, and nothing it did not report. */
function liveFacts(product: Product): Record<string, unknown> {
  const delivery = product.delivery;
  return {
    retailer: product.retailer,
    ...(product.availability === "in-stock" ? { availability: "in-stock" } : {}),
    ...(delivery?.kind === "free"
      ? { delivery: "free" }
      : delivery?.kind === "known"
        ? { delivery: delivery.minor / 100 }
        : {}),
  };
}

async function* searchCatalog(
  input: unknown,
  ctx: ToolContext,
): AsyncGenerator<AgentEvent, ToolResult> {
  const parsed = searchInput.safeParse(input);
  if (!parsed.success) {
    return invalidInput(
      SEARCH_CATALOG,
      parsed.error,
      "an object with any of: category, maxPrice, style, text",
    );
  }

  // The market is the user's setting. The model cannot choose it.
  const query: CatalogQuery = { market: ctx.settings.market };
  const { category, maxPrice, style, text } = parsed.data;
  if (category != null) {
    query.category = category;
  }
  if (maxPrice != null) {
    query.maxPrice = maxPrice;
  }
  if (style != null) {
    query.style = style;
  }
  if (text != null && text !== "") {
    query.text = text;
  }

  yield { type: "status", message: getDictionary(ctx.locale ?? "en").agent.searching };

  const live = isLive(ctx.catalog);
  const products = (live ? searchLive(ctx.catalog, query) : ctx.catalog.search(query)).map((product) => ({
    id: product.id,
    name: product.name,
    category: product.category,
    price: product.price,
    widthCm: product.widthCm,
    styles: product.styles,
    illustrative: product.illustrative,
    ...(live ? liveFacts(product) : {}),
  }));
  return {
    content: JSON.stringify({
      market: ctx.settings.market,
      currency: currencyForMarket(ctx.settings.market),
      products,
      ...(products.length === 0
        ? { note: "No products match. Search again with fewer filters." }
        : {}),
    }),
    isError: false,
  };
}

type Line = { product: Product; quantity: number };

/** price × quantity summed in pence or cents, so the total has no rounding error. */
function totalOf(lines: Line[]): number {
  const cents = lines.reduce(
    (sum, line) => sum + Math.round(line.product.price * 100) * line.quantity,
    0,
  );
  return cents / 100;
}

/**
 * The text given to the image model: the agent's instruction, then which
 * picture is which. The pictures are passed by position, photo first.
 */
function composeInstruction(instruction: string, hasReference: boolean, lines: Line[]): string {
  const parts = [
    instruction,
    "",
    "Image 1 is the photo of the room. Edit this photo. Keep its camera angle, framing and proportions, and leave everything the instruction does not change exactly as it is.",
  ];
  let position = 2;
  if (hasReference) {
    parts.push(`Image ${position} is the reference picture the user attached.`);
    position += 1;
  }
  for (const { product, quantity } of lines) {
    const width = product.widthCm === null ? "" : `, ${product.widthCm} cm wide`;
    parts.push(
      `Image ${position}: ${product.name}${width}. Place ${quantity} of it in the room. It must look exactly like the product in this picture.`,
    );
    position += 1;
  }
  return parts.join("\n");
}

async function* renderRoom(
  input: unknown,
  ctx: ToolContext,
): AsyncGenerator<AgentEvent, ToolResult> {
  const parsed = renderInput.safeParse(input);
  if (!parsed.success) {
    return invalidInput(
      RENDER_ROOM,
      parsed.error,
      ctx.tool.usesCatalog
        ? "an object with instruction (text) and, optionally, products: [{ id, quantity }]"
        : "an object with instruction (text)",
    );
  }
  const requested = parsed.data.products ?? [];

  const { photoUrl, photoSize } = ctx.attachments;
  if (photoUrl === null || photoSize === null) {
    return failure(
      "No photo of the room has been uploaded, so nothing can be rendered. Ask the user to upload a photo of the room, then call render_room again.",
    );
  }

  if (!ctx.tool.usesCatalog && requested.length > 0) {
    return failure(
      `${ctx.tool.name} does not place catalogue products. Nothing was rendered. Call render_room with the instruction only.`,
    );
  }

  // One line per product; a repeated id adds to its quantity.
  const quantities = new Map<string, number>();
  for (const { id, quantity } of requested) {
    quantities.set(id, (quantities.get(id) ?? 0) + (quantity ?? 1));
  }

  const lines: Line[] = [];
  const unknown: string[] = [];
  for (const [id, quantity] of quantities) {
    const product = ctx.catalog.get(id);
    // A product of the other market is not on offer to this user.
    if (!product || product.market !== ctx.settings.market) {
      unknown.push(id);
    } else {
      lines.push({ product, quantity });
    }
  }
  if (unknown.length > 0) {
    return failure(
      `Unknown product id: ${unknown.join(", ")}. Nothing was rendered. Use only ids that search_catalog returned in this conversation.`,
    );
  }
  if (lines.length > MAX_PRODUCTS_PER_RENDER) {
    return failure(
      `A picture can hold at most ${MAX_PRODUCTS_PER_RENDER} different products, and ${lines.length} were given. Nothing was rendered. Choose the most important ones.`,
    );
  }

  const currency = currencyForMarket(ctx.settings.market);
  const total = totalOf(lines);
  const budget = ctx.settings.budget.max;
  if (budget !== null && total > budget) {
    return failure(
      `The products cost ${formatPrice(total, currency, "en")} in total, which is over the budget of ${formatPrice(budget, currency, "en")}. Nothing was rendered. Choose cheaper products or fewer pieces and call render_room again, or tell the user what the budget allows.`,
    );
  }

  // Every packshot is checked before anything is uploaded or rendered: an
  // https URL is used as it is, a file in the catalogue's folder is stored
  // first, and anything else is refused.
  const sources: ProductImageSource[] = [];
  const unusable: string[] = [];
  for (const { product } of lines) {
    const source = productImageSource(product.image);
    if (source === null) {
      unusable.push(product.id);
    } else {
      sources.push(source);
    }
  }
  if (unusable.length > 0) {
    console.error(`[agent] product image refused: ${unusable.join(", ")}`);
    return failure(
      `The picture of ${unusable.join(", ")} cannot be used, so ${unusable.length === 1 ? "this product" : "these products"} cannot be placed. Nothing was rendered. Choose other products and call render_room again.`,
    );
  }

  const referenceUrl = ctx.tool.acceptsReference ? ctx.attachments.referenceUrl : null;

  // The last check before money is spent: a conversation that started within
  // the limits must not run past them.
  const refusal = (await ctx.beforeRender?.()) ?? null;
  if (refusal !== null) {
    yield { type: "limit", reason: refusal.reason, message: refusal.message };
    return { content: "No picture was made: a usage limit was reached.", isError: true, stop: true };
  }

  yield { type: "status", message: getDictionary(ctx.locale ?? "en").agent.rendering };

  let imageUrl: string;
  try {
    // The image service fetches the packshots. It cannot reach this site on a
    // preview deployment or on localhost, so a local file goes by way of storage.
    const packshotUrls = await Promise.all(
      sources.map((source) =>
        source.kind === "remote" ? source.url : ctx.storeProductImage(source.path),
      ),
    );
    const rendered = await ctx.render({
      photoUrl,
      referenceUrls: [...(referenceUrl === null ? [] : [referenceUrl]), ...packshotUrls],
      instruction: composeInstruction(parsed.data.instruction, referenceUrl !== null, lines),
      aspect: photoSize,
    });
    imageUrl = rendered.imageUrl;
  } catch (error) {
    console.error(`[agent] render failed: ${describeFailure(error)}`);
    return failure(
      "The picture could not be generated: the image service failed. Nothing was shown to the user. Tell the user it did not work and offer to try again.",
    );
  }

  const items: RenderedItem[] = lines.map(({ product, quantity }) => ({
    productId: product.id,
    name: product.name,
    price: product.price,
    quantity,
    illustrative: product.illustrative,
  }));

  let designId: string | null = null;
  let shownUrl = imageUrl;
  let preview = false;
  if (ctx.afterRender) {
    try {
      const after = await ctx.afterRender({ imageUrl, photoUrl, items, total, currency });
      designId = after.designId;
      shownUrl = after.imageUrl ?? imageUrl;
      preview = after.preview === true;
    } catch (error) {
      // The picture exists and the user sees it; only the bookkeeping failed.
      console.error(`[agent] a finished render was not recorded: ${describeFailure(error)}`);
    }
  }
  yield {
    type: "render",
    imageUrl: shownUrl,
    items,
    total,
    currency,
    ...(designId === null ? {} : { designId }),
    ...(preview ? { preview: true as const } : {}),
  };

  const list =
    items.length === 0
      ? ""
      : ` with a shopping list of ${items.length === 1 ? "1 product" : `${items.length} products`}, ${formatPrice(total, currency, "en")} in total`;
  return {
    content: `The picture is now shown to the user${list}. Say briefly what changed. Do not repeat the list unless asked.`,
    isError: false,
  };
}

/**
 * Runs one tool call of the model. Yields the events the user should see
 * while it runs and returns the result for the model. A problem with the call
 * is a result with `isError`, so the model can correct it; it is never thrown.
 */
export async function* executeServerTool(
  call: ToolCall,
  ctx: ToolContext,
): AsyncGenerator<AgentEvent, ToolResult> {
  // The model now and then writes a tool's name in another letter case.
  const name = call.name.toLowerCase();

  if (name === SEARCH_CATALOG && ctx.tool.usesCatalog) {
    return yield* searchCatalog(call.input, ctx);
  }
  if (name === RENDER_ROOM) {
    return yield* renderRoom(call.input, ctx);
  }
  const available = toolDefinitions(ctx.tool)
    .map((definition) => definition.name)
    .join(", ");
  return failure(`There is no tool named ${call.name}. The tools are: ${available}.`);
}
