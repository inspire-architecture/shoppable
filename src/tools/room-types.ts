/**
 * The room types of the brief, as the agent is given them and as a design
 * keeps them: always in English. Each page shows its own language's label
 * (`roomTypes` in the dictionaries).
 */
export const roomTypes = [
  "Living room",
  "Bedroom",
  "Dining room",
  "Kitchen",
  "Bathroom",
  "Home office",
  "Hallway",
  "Children's room",
  "Studio flat",
] as const;

export type RoomType = (typeof roomTypes)[number];

export function isRoomType(value: string): value is RoomType {
  return (roomTypes as readonly string[]).includes(value);
}

/** The label of a room type in a page's language; a value that is not one of the list stays as it is. */
export function roomTypeLabel(value: string, labels: Record<RoomType, string>): string {
  return isRoomType(value) ? labels[value] : value;
}
