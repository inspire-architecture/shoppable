// Links from a shopping list to a retailer never point at the retailer
// directly. They go to /go/<id> on this site, which looks the address up on
// the server, records the click and only then sends the visitor on. The id is
// made on the server and says nothing about where it leads. This file has no
// server code in it: the shopping list and the route share the one format.

export type LinkId =
  /** An item of a saved design: the id of its row. */
  | { kind: "item"; itemId: string }
  /** An item of an example design of this site, by the design's slug and the item's place in it. */
  | { kind: "example"; slug: string; index: number };

const ITEM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EXAMPLE_ID = /^example\.([a-z0-9]+(?:-[a-z0-9]+)*)\.(\d{1,3})$/;

/** The id of the link of an example design's item. */
export function exampleLinkId(slug: string, index: number): string {
  return `example.${slug}.${index}`;
}

/** The id of the link of a saved design's item, or null when the item has no usable id. */
export function itemLinkId(itemId: string): string | null {
  return ITEM_ID.test(itemId) ? itemId : null;
}

/** What an id from a /go address names, or null. Anything else is not looked up at all. */
export function parseLinkId(raw: string): LinkId | null {
  if (raw.length > 120) {
    return null;
  }
  if (ITEM_ID.test(raw)) {
    return { kind: "item", itemId: raw };
  }
  const example = EXAMPLE_ID.exec(raw);
  return example ? { kind: "example", slug: example[1], index: Number(example[2]) } : null;
}

export function goPath(linkId: string): string {
  return `/go/${linkId}`;
}

/** The address a stored link may send a visitor to: an https URL, or null. */
export function safeOutboundUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== "string" || raw.length > 2000 || !URL.canParse(raw)) {
    return null;
  }
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") {
    return null;
  }
  return url.href;
}
