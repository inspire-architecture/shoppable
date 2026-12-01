import type { Locale } from "@/i18n/locales";

export type Style = { slug: string; name: string; description: string };

// The description is shown under the style picker and given to the agent, so
// it names materials, colours and shapes rather than a mood.
export const styles: Style[] = [
  {
    slug: "modern",
    name: "Modern",
    description:
      "Clean lines, flat fronts and little ornament. A restrained palette of white, grey, black and navy, with chrome, glass and marble.",
  },
  {
    slug: "scandinavian",
    name: "Scandinavian",
    description:
      "Light and soft. Pale oak or birch, white walls, muted colours such as sage and sand, wool and linen, and simple rounded shapes.",
  },
  {
    slug: "japandi",
    name: "Japandi",
    description:
      "Calm and low. Light ash or oak with black accents, slatted wood, paper and linen, few objects and plenty of empty space.",
  },
  {
    slug: "mid-century",
    name: "Mid-century",
    description:
      "Walnut and teak, tapered legs, brass details and curved shapes, with warm colours such as mustard, rust and forest green.",
  },
  {
    slug: "minimalist",
    name: "Minimalist",
    description:
      "As little as possible. Plain surfaces, hidden storage, one or two materials and a near-monochrome palette, with nothing on show that is not used.",
  },
  {
    slug: "industrial",
    name: "Industrial",
    description:
      "Exposed brick, concrete and black steel, worn leather and reclaimed wood, with metal factory-style lights and dark, earthy colours.",
  },
  {
    slug: "bohemian",
    name: "Bohemian",
    description:
      "Layered and relaxed. Patterned rugs and cushions, rattan and cane, many plants, and warm colours such as terracotta, ochre and deep green.",
  },
  {
    slug: "coastal",
    name: "Coastal",
    description:
      "Bright and airy. White and sand with soft blues, bleached or whitewashed wood, linen, jute and woven textures.",
  },
  {
    slug: "traditional",
    name: "Traditional",
    description:
      "Classic shapes and symmetry. Dark polished wood, panelling, rolled arms and turned legs, with rich colours such as burgundy, navy and bottle green.",
  },
  {
    slug: "country",
    name: "Country",
    description:
      "Homely and practical. Painted wood, a farmhouse table, checks and florals, stoneware, and soft colours such as cream, sage and duck-egg blue.",
  },
  {
    slug: "art-deco",
    name: "Art Deco",
    description:
      "Bold and glamorous. Geometric patterns, fluted and curved forms, velvet, lacquer, brass and mirror, in black, emerald, navy and gold.",
  },
  {
    slug: "mediterranean",
    name: "Mediterranean",
    description:
      "Sun-baked and earthy. Lime-washed walls, terracotta and patterned tiles, arches, wrought iron and olive wood, in white, ochre and blue.",
  },
];

const styleBySlug = new Map(styles.map((style) => [style.slug, style]));

export function getStyle(slug: string): Style | undefined {
  return styleBySlug.get(slug);
}

// The styles as German pages show them. The agent is always given the English
// name and description above.
const stylesDe: Record<string, Omit<Style, "slug">> = {
  modern: {
    name: "Modern",
    description:
      "Klare Linien, glatte Fronten und kaum Verzierungen. Eine zurückhaltende Palette aus Weiß, Grau, Schwarz und Marineblau, mit Chrom, Glas und Marmor.",
  },
  scandinavian: {
    name: "Skandinavisch",
    description:
      "Hell und weich. Helle Eiche oder Birke, weiße Wände, gedämpfte Farben wie Salbei und Sand, Wolle und Leinen und schlichte, runde Formen.",
  },
  japandi: {
    name: "Japandi",
    description:
      "Ruhig und niedrig. Helle Esche oder Eiche mit schwarzen Akzenten, Holzlamellen, Papier und Leinen, wenige Dinge und viel freier Raum.",
  },
  "mid-century": {
    name: "Mid-Century",
    description:
      "Walnuss und Teak, schräg gestellte, schmal zulaufende Beine, Details aus Messing und geschwungene Formen, mit warmen Farben wie Senfgelb, Rostrot und Waldgrün.",
  },
  minimalist: {
    name: "Minimalistisch",
    description:
      "So wenig wie möglich. Glatte Flächen, verborgener Stauraum, ein oder zwei Materialien und eine fast einfarbige Palette; offen steht nur, was gebraucht wird.",
  },
  industrial: {
    name: "Industrial",
    description:
      "Sichtbarer Ziegel, Beton und schwarzer Stahl, abgenutztes Leder und Altholz, mit Fabrikleuchten aus Metall und dunklen, erdigen Farben.",
  },
  bohemian: {
    name: "Boho",
    description:
      "Vielschichtig und entspannt. Gemusterte Teppiche und Kissen, Rattan und Rohrgeflecht, viele Pflanzen und warme Farben wie Terrakotta, Ocker und Tiefgrün.",
  },
  coastal: {
    name: "Küstenstil",
    description:
      "Hell und luftig. Weiß und Sand mit sanften Blautönen, gebleichtes oder weiß gekalktes Holz, Leinen, Jute und geflochtene Strukturen.",
  },
  traditional: {
    name: "Klassisch",
    description:
      "Klassische Formen und Symmetrie. Dunkles, poliertes Holz, Wandvertäfelung, gerollte Armlehnen und gedrechselte Beine, mit satten Farben wie Bordeaux, Marineblau und Flaschengrün.",
  },
  country: {
    name: "Landhaus",
    description:
      "Wohnlich und praktisch. Lackiertes Holz, ein Bauerntisch, Karos und Blumenmuster, Steinzeug und sanfte Farben wie Creme, Salbei und Entenei-Blau.",
  },
  "art-deco": {
    name: "Art déco",
    description:
      "Kühn und glamourös. Geometrische Muster, kannelierte und geschwungene Formen, Samt, Lack, Messing und Spiegel, in Schwarz, Smaragd, Marineblau und Gold.",
  },
  mediterranean: {
    name: "Mediterran",
    description:
      "Sonnig und erdig. Gekalkte Wände, Terrakotta und gemusterte Fliesen, Bögen, Schmiedeeisen und Olivenholz, in Weiß, Ocker und Blau.",
  },
};

/** The styles as a page in `locale` shows them, in the same order and with the same slugs. */
export function localizedStyles(locale: Locale): Style[] {
  return locale === "de"
    ? styles.map((style) => ({ slug: style.slug, ...(stylesDe[style.slug] ?? style) }))
    : styles;
}

/** One style as a page in `locale` shows it. */
export function getLocalizedStyle(slug: string, locale: Locale): Style | undefined {
  const style = getStyle(slug);
  if (style === undefined || locale !== "de") {
    return style;
  }
  return { slug, ...(stylesDe[slug] ?? style) };
}
