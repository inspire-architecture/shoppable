import { z } from "zod";
import { productCategories } from "@/catalog/types";
import { countries } from "@/markets/countries";
import { isRoomType, type RoomType } from "@/tools/room-types";
import { parseMajor } from "./money";

// What the budget API accepts. Every bound keeps one request cheap: the
// optimizer's work grows with the budget in whole units, the number of
// candidates and the number of categories.

export const MAX_BUDGET_MAJOR = 100_000;
export const MAX_PRODUCTS = 200;
export const MAX_CATEGORIES = 9;
export const MAX_QUANTITY = 12;

const category = z.enum(productCategories);
const currency = z.enum(["EUR", "GBP", "USD"]);
const countryCode = z.enum(countries.map((c) => c.code) as [string, ...string[]]);
const score = z.number().int().min(0).max(100);
const productId = z.string().min(1).max(100);

const need = z.strictObject({
  category,
  priority: z.number().int().min(1).max(9),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
});

const briefFields = {
  budget: z.string().max(20),
  currency,
  country: countryCode,
  roomType: z.string().refine(isRoomType, "must be a room type").transform((v) => v as RoomType),
  reserveBasisPoints: z.number().int().min(0).max(3000).default(500),
  required: z.array(need).min(1).max(MAX_CATEGORIES),
  optional: z.array(need).max(MAX_CATEGORIES).default([]),
  preserved: z.array(category).max(MAX_CATEGORIES).default([]),
  wallLengthCm: z.number().min(1).max(5000).nullable().default(null),
  productIds: z
    .array(productId)
    .min(1)
    .max(MAX_PRODUCTS)
    .refine((ids) => new Set(ids).size === ids.length, "must not repeat a product"),
  scores: z
    .record(productId, z.strictObject({ style: score.optional(), quality: score.optional() }))
    .refine((s) => Object.keys(s).length <= MAX_PRODUCTS, "too many scores")
    .default({}),
};

type BriefShape = {
  budget: string;
  currency: string;
  required: { category: string }[];
  optional: { category: string }[];
};

function checkBrief(value: BriefShape, ctx: z.RefinementCtx): void {
  let minor: number;
  try {
    minor = parseMajor(value.budget, value.currency as "EUR").minor;
  } catch {
    ctx.addIssue({ code: "custom", path: ["budget"], message: "must be an amount with at most two decimals" });
    return;
  }
  if (minor <= 0 || minor > MAX_BUDGET_MAJOR * 100) {
    ctx.addIssue({ code: "custom", path: ["budget"], message: `must be above 0 and at most ${MAX_BUDGET_MAJOR}` });
  }
  const categories = [...value.required, ...value.optional].map((n) => n.category);
  if (categories.length > MAX_CATEGORIES) {
    ctx.addIssue({ code: "custom", path: ["optional"], message: `at most ${MAX_CATEGORIES} categories in all` });
  }
  if (new Set(categories).size !== categories.length) {
    ctx.addIssue({ code: "custom", path: ["optional"], message: "a category may be listed once" });
  }
}

export const packagesRequest = z.strictObject(briefFields).superRefine(checkBrief);

export const replaceRequest = z
  .strictObject({
    ...briefFields,
    selection: z.array(z.strictObject({ category, productId })).min(1).max(MAX_CATEGORIES),
    category,
    productId,
  })
  .superRefine(checkBrief);

export type PackagesRequest = z.infer<typeof packagesRequest>;
export type ReplaceRequest = z.infer<typeof replaceRequest>;
