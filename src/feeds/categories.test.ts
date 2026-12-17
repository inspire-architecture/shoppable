// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mapCategory } from "./categories";

describe("mapCategory", () => {
  it.each([
    [["Living Room > Sofas"], "sofa"],
    [["Wohnzimmer > Couchtische"], "table"],
    [["Sofa table"], "table"],
    [["Coffee tables"], "table"],
    [["Esszimmerstühle"], "chair"],
    [["Dining chairs"], "chair"],
    [["Sessel"], "armchair"],
    [["Armchairs"], "armchair"],
    [["Stehleuchte"], "lighting"],
    [["Floor lamps"], "lighting"],
    [["Teppich"], "rug"],
    [["Kommode"], "storage"],
    [["Sideboards"], "storage"],
    [["Boxspringbett"], "bed"],
    [["Vase"], "decor"],
  ] as const)("maps %j to %s", (texts, category) => {
    expect(mapCategory([...texts])).toBe(category);
  });

  it("returns null when nothing matches", () => {
    expect(mapCategory([null, "", "Fridge freezer"])).toBeNull();
  });

  it("falls through to later texts when earlier ones do not match", () => {
    expect(mapCategory([null, "Furniture", "Oak dining chair"])).toBe("chair");
  });

  it("does not take kitchen appliances for storage", () => {
    expect(mapCategory(["Küche > Kühlgeräte", "Kitchen", "Kühlschrank Kombi"])).toBeNull();
    expect(mapCategory(["Gefrierschrank"])).toBeNull();
    expect(mapCategory(["Fridge freezer"])).toBeNull();
  });

  it("does not match inside unrelated words", () => {
    // "bed" in "bedding", "rug" in "drug"
    expect(mapCategory(["Bedding sets"])).toBeNull();
  });

  it.each([
    [["Esstischstühle"], "chair"],
    [["Heimtextilien > Sofakissen"], "decor"],
    [["Sofakissen"], "decor"],
    [["Chair cushion"], "decor"],
    [["Stuhlkissen"], "decor"],
    [["Nachttischlampe"], "lighting"],
    [["Table lamp"], "lighting"],
    [["Sofa bed"], "sofa"],
    [["Bettsofa"], "sofa"],
    [["Bedside tables"], "table"],
    [["Tischleuchte"], "lighting"],
    [["Möbel > Tische > Esstischstühle"], "chair"],
    [["Möbel > Sofas > Angebote"], "sofa"],
    [["Ecksofa Bergen mit Hocker"], "sofa"],
    [["Samtsofa Oslo, Dreisitzer"], "sofa"],
    [["Kissen für Sofa"], "decor"],
  ] as const)("takes the head noun: %j is %s", (texts, category) => {
    expect(mapCategory([...texts])).toBe(category);
  });

  it.each([
    "Betten & Matratzen > Matratzen",
    "Taschenfederkernmatratze",
    "Mattress topper",
    "Hundebett",
    "Pet bed",
    "Doll bed",
    "Puppenbett",
    "Sofa cover",
    "Sofabezug",
    "Sofa legs",
    "Tischbeine",
    "Bed linen",
    "Teppichunterlage",
    "Rug pad",
    "Sofas > Zubehör",
    "Sessel-Überwurf",
    "Stuhlauflage",
  ])("does not take %j for furniture", (text) => {
    expect(mapCategory([text])).toBeNull();
  });

  it("lets the next text decide when a list names two categories", () => {
    expect(mapCategory(["Sofas & Sessel", null, "Sessel Bergen"])).toBe("armchair");
    expect(mapCategory(["Sofas & Sessel"])).toBeNull();
    expect(mapCategory(["Sofas und Ecksofas"])).toBe("sofa");
  });
});
