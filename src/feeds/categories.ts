import type { Category } from "@/budget/types";

// Feed categories are free text in English or German. A row is mapped only
// when a rule matches; a guessed category would put a lamp in the sofa slot.
//
// English words match as whole words, with an optional plural "s"/"es".
// German parts match anywhere in a word, because German joins nouns
// ("Esszimmerstühle", "Boxspringbett"). The first matching rule wins, so
// specific phrases come before the single words they contain
// ("couchtisch" before "couch", "tischleuchte" before "tisch").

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
    words: ["sofa table", "coffee table", "side table", "dining table", "console table", "bedside table", "desk"],
    parts: ["couchtisch", "beistelltisch", "esstisch", "konsolentisch", "nachttisch", "schreibtisch"],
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
  { category: "table", words: ["table"], parts: ["tisch"] },
];

/** Texts that look like a category but are not furniture: they map to nothing. */
const NOT_FURNITURE = ["kühlschrank", "gefrierschrank", "kühlgerät", "fridge", "freezer", "bettwäsche", "bettdecke", "bettlaken", "bedding", "duvet", "tischdecke", "tablecloth", "lampenschirm", "lampshade", "bulb", "leuchtmittel"];

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const compiled = CATEGORY_RULES.map((rule) => ({
  category: rule.category,
  words: rule.words.map((w) => new RegExp(`(?<!\\p{L})${escape(w)}(?:s|es)?(?!\\p{L})`, "u")),
  parts: rule.parts.map((p) => p),
}));

/**
 * The category of a feed row, from its texts in order (merchant category,
 * network category, product name), or null when no rule matches.
 */
export function mapCategory(texts: readonly (string | null | undefined)[]): Category | null {
  for (const raw of texts) {
    const text = (raw ?? "").toLowerCase().trim();
    if (text === "" || NOT_FURNITURE.some((n) => text.includes(n))) continue;
    for (const rule of compiled) {
      if (rule.words.some((re) => re.test(text)) || rule.parts.some((p) => text.includes(p))) {
        return rule.category;
      }
    }
  }
  return null;
}
