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
