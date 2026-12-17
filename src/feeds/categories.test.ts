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
});
