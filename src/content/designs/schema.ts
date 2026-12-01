import { z } from "zod";
import { siteConfig } from "@/config/site";

const text = z.string().trim().min(1, "must not be empty");

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const itemSchema = z.strictObject({
  name: text,
  // The German name, shown on German pages. Without it they show `name`.
  nameDe: text.optional(),
  category: z.enum([
    "sofa",
    "armchair",
    "chair",
    "bed",
    "table",
    "lighting",
    "rug",
    "storage",
    "decor",
  ]),
  retailer: text.nullable(),
  price: z.number().positive("must be greater than 0").nullable(),
  url: z.string().refine(isHttpsUrl, "must be an https:// URL").nullable(),
  match: z.enum(["exact", "similar"]),
  widthCm: z.number().positive("must be greater than 0").nullable(),
  // How many of this piece the design uses. A file may leave it out for one.
  quantity: z
    .number()
    .int("must be a whole number")
    .positive("must be greater than 0")
    .default(1),
});

const designSchema = z
  .strictObject({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be kebab-case, e.g. small-living-room"),
    title: text,
    roomType: text,
    style: text,
    // The German title, room type and style, shown on German pages. A field
    // that is left out falls back to the English one.
    titleDe: text.optional(),
    roomTypeDe: text.optional(),
    styleDe: text.optional(),
    country: z.enum(["GB", "DE"]),
    currency: z.enum(["GBP", "EUR"]),
    beforeImage: z.string(),
    afterImage: z.string(),
    isExample: z.boolean(),
    items: z.array(itemSchema).min(1, "must contain at least one item"),
  })
  .superRefine((design, ctx) => {
    // Images are always the design's own files under public/designs/<slug>/,
    // never a remote or shared image.
    for (const [field, file] of [
      ["beforeImage", "before.jpg"],
      ["afterImage", "after.jpg"],
    ] as const) {
      const expected = `/designs/${design.slug}/${file}`;
      if (design[field] !== expected) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `must be "${expected}"`,
        });
      }
    }

    const market = siteConfig.markets.find((m) => m.country === design.country);
    if (market && market.currency !== design.currency) {
      ctx.addIssue({
        code: "custom",
        path: ["currency"],
        message: `must be ${market.currency} for country ${design.country}`,
      });
    }
  });

export type DesignItem = z.infer<typeof itemSchema>;
export type Design = z.infer<typeof designSchema>;

/**
 * Validates the content of one design file. Throws an Error with one line per
 * problem, each formatted as "<fileName>: <field path>: <reason>".
 */
export function parseDesign(raw: unknown, fileName: string): Design {
  const result = designSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }
  const lines = result.error.issues.map((issue) => {
    const fieldPath = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return `${fileName}: ${fieldPath}: ${issue.message}`;
  });
  throw new Error(lines.join("\n"));
}
