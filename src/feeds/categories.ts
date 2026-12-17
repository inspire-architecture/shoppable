import type { Category } from "@/budget/types";

// Feed categories are free text in English or German. A row is mapped only
// when a rule matches; a guessed category would put a lamp in the sofa slot,
// and since every search is cheapest first, a cushion in the sofa slot would
// head every sofa search.
//
// English words match as whole words, with an optional plural "s"/"es".
// German parts match anywhere in a word, because German joins nouns
// ("Esszimmerstühle", "Boxspringbett"). What a text names is its head noun:
// - in a category path ("Möbel > Tische > Esstischstühle"), the last segment
//   that names anything;
// - after a "mit/with/für/for…" tail is cut off ("Ecksofa mit Hocker");
// - of the matches left, the one that ends last ("Sofakissen" is a cushion,
//   "Esstischstühle" are chairs, "table lamp" is a lamp), the longer one when
//   two end together ("sofa bed" is a sofa).
// A list of two categories ("Sofas & Sessel") says nothing: the next text
// decides. Texts naming accessories, mattresses, pet or toy items map to
// nothing at all.

export type CategoryRule = {
  category: Category;
  /** English, lower-case: whole words or phrases, optional plural. */
  words: readonly string[];
  /** German, lower-case: matched anywhere in a word. */
  parts: readonly string[];
};

export const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    category: "table",
    words: ["table", "sofa table", "coffee table", "side table", "dining table", "console table", "bedside table", "desk"],
    parts: ["tisch"],
  },
  {
    category: "lighting",
    words: ["lamp", "floor lamp", "table lamp", "pendant light", "ceiling light", "wall light", "chandelier", "lighting"],
    parts: ["leuchte", "lampe", "kronleuchter", "beleuchtung"],
  },
  { category: "armchair", words: ["armchair", "accent chair", "lounge chair", "recliner"], parts: ["sessel"] },
  { category: "chair", words: ["chair", "stool", "bar stool"], parts: ["stuhl", "stühle", "hocker"] },
  { category: "sofa", words: ["sofa", "couch", "settee", "sofa bed"], parts: ["sofa", "couch"] },
  { category: "bed", words: ["bed", "bed frame"], parts: ["bett"] },
  {
    category: "storage",
    words: ["sideboard", "cabinet", "wardrobe", "bookcase", "shelf", "shelves", "shelving", "chest of drawers", "dresser"],
    parts: ["kommode", "schrank", "regal", "sideboard"],
  },
  { category: "rug", words: ["rug", "runner rug"], parts: ["teppich"] },
  {
    category: "decor",
    words: ["vase", "mirror", "cushion", "throw", "wall art", "plant pot", "decor"],
    parts: ["vase", "spiegel", "kissen", "dekoration", "wandbild", "übertopf"],
  },
];

/**
 * Texts that look like a category but are not furniture: a text containing
 * one maps to nothing. German parts match anywhere, English words whole.
 */
const NOT_FURNITURE = {
  parts: [
    "kühlschrank", "gefrierschrank", "kühlgerät", "bettwäsche", "bettdecke", "bettlaken", "tischdecke",
    "lampenschirm", "leuchtmittel", "matratze", "lattenrost", "bezug", "husse", "überwurf", "auflage",
    "unterlage", "tischbein", "möbelbein", "möbelfüß", "zubehör", "ersatzteil", "hundebett", "hunde",
    "katzen", "haustier", "puppe", "spielzeug",
  ],
  words: [
    "fridge", "freezer", "bedding", "duvet", "tablecloth", "lampshade", "lamp shade", "bulb", "mattress",
    "topper", "linen", "cover", "slipcover", "leg", "pad", "accessory", "accessories", "spare part", "pet",
    "dog", "cat", "doll", "toy",
  ],
};

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function wordPattern(word: string, flags: string): RegExp {
  return new RegExp(`(?<!\\p{L})${escape(word)}(?:s|es)?(?!\\p{L})`, flags);
}

const compiled = CATEGORY_RULES.map((rule) => ({
  category: rule.category,
  words: rule.words.map((w) => wordPattern(w, "gu")),
  parts: rule.parts,
}));

const excludedWords = NOT_FURNITURE.words.map((w) => wordPattern(w, "u"));

function excluded(text: string): boolean {
  return NOT_FURNITURE.parts.some((p) => text.includes(p)) || excludedWords.some((re) => re.test(text));
}

/** Path separators in a category text. */
const SEGMENTS = /\s*[>/|]\s*/u;
/** "… mit Hocker", "… with cushions": what follows is not the item itself. */
const ATTACHMENT = /\s(?:mit|with|inkl\.?|incl\.?|including|für|for|ohne|without)\s.*$/u;
/** The items of a list: "Sofas & Sessel", "Tische und Stühle", "Sofa, Dreisitzer". */
const ITEMS = /\s*(?:[,&+]|\bund\b|\band\b)\s*/u;

/** The category of the head noun of one item, or null. */
function headCategory(item: string): Category | null {
  let best: { end: number; length: number; category: Category } | null = null;
  const consider = (end: number, length: number, category: Category) => {
    if (best === null || end > best.end || (end === best.end && length > best.length)) {
      best = { end, length, category };
    }
  };
  for (const rule of compiled) {
    for (const re of rule.words) {
      for (const m of item.matchAll(re)) consider(m.index + m[0].length, m[0].length, rule.category);
    }
    for (const part of rule.parts) {
      for (let at = item.indexOf(part); at !== -1; at = item.indexOf(part, at + 1)) {
        consider(at + part.length, part.length, rule.category);
      }
    }
  }
  return (best as { category: Category } | null)?.category ?? null;
}

/** What one text names: a category, "ambiguous" for a list of two, or null for nothing. */
function textCategory(text: string): Category | "ambiguous" | null {
  const segments = text.split(SEGMENTS).filter((segment) => segment !== "");
  for (let i = segments.length - 1; i >= 0; i--) {
    const items = segments[i].replace(ATTACHMENT, "").split(ITEMS);
    const found = new Set(items.map(headCategory).filter((c): c is Category => c !== null));
    if (found.size === 1) return [...found][0];
    if (found.size > 1) return "ambiguous";
  }
  return null;
}

/**
 * The category of a feed row, from its texts in order (merchant category,
 * network category, product name), or null when none names one.
 */
export function mapCategory(texts: readonly (string | null | undefined)[]): Category | null {
  for (const raw of texts) {
    const text = (raw ?? "").toLowerCase().trim();
    if (text === "" || excluded(text)) continue;
    const category = textCategory(text);
    if (category !== null && category !== "ambiguous") return category;
  }
  return null;
}
