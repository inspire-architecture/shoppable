import type { Product } from "@/catalog/types";
import type { CountryCode } from "@/markets/countries";
import type { RoomType } from "@/tools/room-types";
import type { Currency, Money } from "./money";

export type Category = Product["category"];

/** A delivery cost as the source states it. Unknown is never guessed. */
export type Delivery = { kind: "known"; minor: number } | { kind: "free" } | { kind: "unknown" };

/** A product offered to the engine, with prices from the server only. */
export type Candidate = {
  productId: string;
  merchantId: string | null;
  name: string;
  category: Category;
  currency: Currency;
  /** The price of one piece in minor units, or null when no source gives one. */
  priceMinor: number | null;
  /** Delivery per piece. */
  delivery: Delivery;
  /** A fee charged once per merchant order, when the merchant states one. */
  merchantFeeMinor: number | null;
  widthCm: number | null;
  availability: "in-stock" | "out-of-stock" | "unknown";
  taxIncluded: boolean;
  illustrative: boolean;
  /** Fit to the brief, 0 to 100. Never affects money. */
  styleScore: number;
  /** Materials and verified ratings, 0 to 100. Never affects money. */
  qualityScore: number;
};

export type CategoryNeed = { category: Category; priority: number; quantity: number };

export type Brief = {
  budget: Money;
  /** The contingency reserve in basis points; 500 is 5 %. */
  reserveBasisPoints: number;
  country: CountryCode;
  roomType: RoomType;
  required: CategoryNeed[];
  optional: CategoryNeed[];
  /** Categories the customer keeps their own pieces for. */
  preserved: Category[];
  /** The length of one wall the customer measured, for the size check. */
  wallLengthCm: number | null;
};

export type SizeStatus = "fits" | "too-wide" | "not-checked";

export type ExclusionReason =
  | "no-price"
  | "currency"
  | "out-of-stock"
  | "too-wide"
  | "not-requested"
  | "preserved"
  | "unknown-product";

export type Exclusion = { productId: string; reason: ExclusionReason };

/** A candidate that may be chosen, with its size status and the known cost of one piece. */
export type Eligible = Candidate & {
  priceMinor: number;
  size: SizeStatus;
  /** Price plus known delivery for one piece. Unknown delivery adds nothing here. */
  unitCostMinor: number;
};
