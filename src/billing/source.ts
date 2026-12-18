import type { Locale } from "@/i18n/locales";
import type { Currency } from "@/designs/types";
import type { PackagePrice } from "./offers";
import type { PackageCode } from "./packages";

// Where orders, projects and prices live. The Supabase project implements it
// with the service role (supabase-source.ts), the tests with plain memory
// (memory-source.ts). Every change of state that must be atomic is one call
// here, and in the database one function: see migrations/0003_payments.sql.
//
// Methods that take a `userId` act on that user's rows only; the caller
// passes the id of the server session.

export type OrderStatus = "pending" | "paid" | "expired" | "failed" | "refunded" | "partially_refunded";

export type Order = {
  id: string;
  /** Null once the customer has deleted their account. */
  userId: string | null;
  customerEmail: string;
  packageCode: PackageCode;
  currency: Currency;
  /** The language the customer ordered in: their emails and first room name use it. */
  locale: Locale;
  amountMinor: number;
  /** The free preview this order unlocks, if any. */
  designId: string | null;
  status: OrderStatus;
  refundedMinor: number;
  consentAt: string;
  consentVersion: string;
  stripeSessionId: string | null;
  stripePaymentIntent: string | null;
  createdAt: string;
  paidAt: string | null;
  refundedAt: string | null;
};

export type NewOrder = Pick<
  Order,
  | "userId"
  | "customerEmail"
  | "packageCode"
  | "currency"
  | "locale"
  | "amountMinor"
  | "designId"
  | "consentAt"
  | "consentVersion"
>;

export type ProjectRoom = { room: string; chosenDesignId: string | null };

export type Project = {
  id: string;
  userId: string | null;
  orderId: string;
  packageCode: PackageCode;
  name: string;
  designsTotal: number;
  designsUsed: number;
  roomsTotal: number;
  budgetBreakdown: boolean;
  homeList: boolean;
  status: "active" | "revoked";
  createdAt: string;
  rooms: ProjectRoom[];
};

export type FulfilResult = "missing" | "already" | "mismatch" | "fulfilled";
export type AttachResult = "ok" | "used-up" | "rooms" | "unavailable" | "no-design";
export type CheckResult = Exclude<AttachResult, "no-design">;
export type RefundResult = "missing" | "unchanged" | "refunded" | "partially_refunded";

export interface BillingSource {
  listPrices(): Promise<PackagePrice[]>;
  setPrice(price: {
    packageCode: PackageCode;
    currency: Currency;
    amountMinor: number;
    active: boolean;
    updatedBy: string;
  }): Promise<void>;

  createOrder(order: NewOrder): Promise<Order>;
  setOrderSession(orderId: string, sessionId: string): Promise<void>;
  setOrderPaymentIntent(orderId: string, paymentIntent: string): Promise<void>;
  getOrder(orderId: string): Promise<Order | null>;
  getOrderForUser(userId: string, orderId: string): Promise<Order | null>;
  findOrderByPaymentIntent(paymentIntent: string): Promise<Order | null>;
  /** Newest first. */
  listOrders(userId: string): Promise<Order[]>;
  /** Newest first; `before` is an ISO timestamp. */
  listAllOrders(options: { limit: number; before: string | null }): Promise<Order[]>;
  /** Changes a pending order only; true when it changed. */
  markOrder(orderId: string, to: "expired" | "failed"): Promise<boolean>;

  /** "processed" when the event was handled before; otherwise it is recorded and "new". */
  recordEvent(id: string, type: string): Promise<"new" | "processed">;
  markEventProcessed(id: string): Promise<void>;

  fulfilOrder(payment: {
    orderId: string;
    sessionId: string;
    paymentIntent: string | null;
    amountMinor: number;
    currency: string;
  }): Promise<FulfilResult>;
  /** `refundedMinor` is the total refunded so far, as Stripe reports it. */
  /** The outcome, and the total refunded before this call (read under the lock). */
  recordRefund(orderId: string, refundedMinor: number): Promise<{ result: RefundResult; previousMinor: number }>;
  setProjectStatusForOrder(orderId: string, status: "active" | "revoked", onlyIfPaid: boolean): Promise<boolean>;

  /** Newest first. */
  listProjects(userId: string): Promise<Project[]>;
  getProject(userId: string, projectId: string): Promise<Project | null>;
  /** The project a design was made with, whoever's it is; null for a free design. */
  getProjectForDesign(designId: string): Promise<Project | null>;
  /** Whether the design is the user's own free preview: not full size and in no project. */
  isOwnPreview(userId: string, designId: string): Promise<boolean>;
  /** Whether a render may use the project. Reads only. */
  checkProject(userId: string, projectId: string, room: string): Promise<CheckResult>;
  attachDesign(projectId: string, userId: string, designId: string, room: string): Promise<AttachResult>;
  /** Makes a design of the project the chosen one of its room; false when it is not in that room. */
  chooseDesign(userId: string, projectId: string, room: string, designId: string): Promise<boolean>;
}
