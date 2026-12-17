import type { RoomType } from "@/tools/room-types";
import type { Category } from "./types";

/** Pieces that stand along a wall, so a measured wall can rule them out. */
export const WALL_CATEGORIES: ReadonlySet<Category> = new Set<Category>(["sofa", "bed", "storage"]);

const HEROES: Partial<Record<RoomType, readonly Category[]>> = {
  "Living room": ["sofa", "table"],
  Bedroom: ["bed"],
  "Dining room": ["table", "chair"],
  "Home office": ["table", "chair"],
  "Studio flat": ["sofa", "bed"],
};

/** The pieces that make the room, which the Premium package spends more on. */
export function heroCategories(roomType: RoomType): ReadonlySet<Category> {
  return new Set(HEROES[roomType] ?? []);
}

export type CategoryGroup = "furniture" | "lighting" | "textiles" | "decor" | "storage";

const GROUPS: Record<Category, CategoryGroup> = {
  sofa: "furniture",
  armchair: "furniture",
  chair: "furniture",
  bed: "furniture",
  table: "furniture",
  lighting: "lighting",
  rug: "textiles",
  storage: "storage",
  decor: "decor",
};

export function categoryGroup(category: Category): CategoryGroup {
  return GROUPS[category];
}
