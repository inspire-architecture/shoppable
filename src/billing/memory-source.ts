import { randomUUID } from "node:crypto";
import type { PackagePrice } from "./offers";
import { PACKAGE_NAMES, PACKAGES } from "./packages";
import type {
  AttachResult,
  BillingSource,
  CheckResult,
  FulfilResult,
  Order,
  Project,
} from "./source";

// The billing rules in plain memory, for the tests and the development fake.
// They follow the SQL functions in migrations/0003_payments.sql one for one;
// supabase/tests/payments.sql checks the SQL against the same cases.

export type MemoryDesign = { userId: string; projectId: string | null; room: string | null; preview: boolean };
export type MemoryPayment = { orderId: string; userId: string | null; providerRef: string | null; amountMinor: number };

export type BillingState = {
  prices: PackagePrice[];
  orders: Order[];
  projects: Project[];
  events: Map<string, { type: string; processed: boolean }>;
  /** The designs this source may attach, by id. */
  designs: Map<string, MemoryDesign>;
  payments: MemoryPayment[];
};

const NAMES = PACKAGE_NAMES;

export function emptyBillingState(): BillingState {
  const seeded = "2026-12-17T00:00:00.000Z";
  return {
    prices: [
      { packageCode: "basic", currency: "EUR", amountMinor: 490, active: true, updatedAt: seeded, updatedBy: null },
      { packageCode: "smart", currency: "EUR", amountMinor: 990, active: true, updatedAt: seeded, updatedBy: null },
      { packageCode: "complete", currency: "EUR", amountMinor: 2490, active: true, updatedAt: seeded, updatedBy: null },
    ],
    orders: [],
    projects: [],
    events: new Map(),
    designs: new Map(),
    payments: [],
  };
}

const clone = <T>(value: T): T => structuredClone(value);

export function memoryBillingSource(
  state: BillingState = emptyBillingState(),
  options: { now?: () => Date } = {},
): BillingSource {
  // Strictly increasing times, so that "newest first" is well defined even
  // when a test makes two orders in the same millisecond.
  let last = 0;
  const now = (): string => {
    const time = Math.max((options.now?.() ?? new Date()).getTime(), last + 1);
    last = time;
    return new Date(time).toISOString();
  };
  const newestFirst = <T extends { createdAt: string }>(rows: T[]): T[] =>
    [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const order = (id: string) => state.orders.find((o) => o.id === id) ?? null;
  const project = (id: string) => state.projects.find((p) => p.id === id) ?? null;

  function check(p: Project | null, userId: string, room: string): CheckResult {
    if (p === null || p.userId !== userId || p.status !== "active") return "unavailable";
    if (p.designsUsed >= p.designsTotal) return "used-up";
    if (!p.rooms.some((r) => r.room === room) && p.rooms.length >= p.roomsTotal) return "rooms";
    return "ok";
  }

  function attach(projectId: string, userId: string, designId: string, rawRoom: string): AttachResult {
    const room = rawRoom.trim();
    if (room.length < 1 || room.length > 60) throw new Error("A room name has 1 to 60 characters.");
    const p = project(projectId);
    if (p === null || p.userId !== userId || p.status !== "active") return "unavailable";
    const design = state.designs.get(designId);
    if (design === undefined || design.userId !== userId || design.projectId !== null) return "no-design";
    const verdict = check(p, userId, room);
    if (verdict !== "ok") return verdict;
    p.designsUsed += 1;
    Object.assign(design, { projectId, room, preview: false });
    const existing = p.rooms.find((r) => r.room === room);
    if (existing) existing.chosenDesignId = designId;
    else p.rooms.push({ room, chosenDesignId: designId });
    return "ok";
  }

  return {
    async listPrices() {
      return clone(state.prices);
    },
    async setPrice({ packageCode, currency, amountMinor, active, updatedBy }) {
      const updatedAt = now();
      const existing = state.prices.find((p) => p.packageCode === packageCode && p.currency === currency);
      if (existing) Object.assign(existing, { amountMinor, active, updatedBy, updatedAt });
      else state.prices.push({ packageCode, currency, amountMinor, active, updatedBy, updatedAt });
    },

    async createOrder(input) {
      const created: Order = {
        ...input,
        id: randomUUID(),
        status: "pending",
        refundedMinor: 0,
        stripeSessionId: null,
        stripePaymentIntent: null,
        createdAt: now(),
        paidAt: null,
        refundedAt: null,
      };
      state.orders.push(created);
      return clone(created);
    },
    async setOrderSession(orderId, sessionId) {
      const o = order(orderId);
      if (o) o.stripeSessionId = sessionId;
    },
    async setOrderPaymentIntent(orderId, paymentIntent) {
      const o = order(orderId);
      if (o && o.stripePaymentIntent === null) o.stripePaymentIntent = paymentIntent;
    },
    async getOrder(orderId) {
      return clone(order(orderId));
    },
    async getOrderForUser(userId, orderId) {
      const o = order(orderId);
      return o !== null && o.userId === userId ? clone(o) : null;
    },
    async findOrderByPaymentIntent(paymentIntent) {
      return clone(state.orders.find((o) => o.stripePaymentIntent === paymentIntent) ?? null);
    },
    async listOrders(userId) {
      return clone(newestFirst(state.orders.filter((o) => o.userId === userId)));
    },
    async listAllOrders({ limit, before }) {
      return clone(newestFirst(state.orders.filter((o) => before === null || o.createdAt < before)).slice(0, limit));
    },
    async markOrder(orderId, to) {
      const o = order(orderId);
      if (o === null || o.status !== "pending") return false;
      o.status = to;
      return true;
    },

    async recordEvent(id, type) {
      const seen = state.events.get(id);
      if (seen?.processed) return "processed";
      if (!seen) state.events.set(id, { type, processed: false });
      return "new";
    },
    async markEventProcessed(id) {
      const seen = state.events.get(id);
      if (seen) seen.processed = true;
    },

    async fulfilOrder({ orderId, sessionId, paymentIntent, amountMinor, currency }): Promise<FulfilResult> {
      const o = order(orderId);
      if (o === null || o.stripeSessionId !== sessionId) return "missing";
      if (o.status !== "pending" && o.status !== "expired") return "already";
      if (amountMinor !== o.amountMinor || currency.toUpperCase() !== o.currency) {
        o.status = "failed";
        o.stripePaymentIntent ??= paymentIntent;
        return "mismatch";
      }
      const paidAt = now();
      Object.assign(o, { status: "paid", paidAt, stripePaymentIntent: paymentIntent ?? o.stripePaymentIntent });
      const rights = PACKAGES[o.packageCode];
      const created: Project = {
        id: randomUUID(),
        userId: o.userId,
        orderId: o.id,
        packageCode: o.packageCode,
        name: NAMES[o.packageCode],
        designsTotal: rights.designs,
        designsUsed: 0,
        roomsTotal: rights.rooms,
        budgetBreakdown: rights.budgetBreakdown,
        homeList: rights.homeList,
        status: "active",
        createdAt: paidAt,
        rooms: [],
      };
      state.projects.push(created);
      state.payments.push({ orderId: o.id, userId: o.userId, providerRef: o.stripePaymentIntent, amountMinor: o.amountMinor });
      if (o.designId !== null && o.userId !== null) {
        attach(created.id, o.userId, o.designId, o.locale === "de" ? "Raum 1" : "Room 1");
      }
      return "fulfilled";
    },
    async recordRefund(orderId, refundedMinor) {
      const o = order(orderId);
      if (o === null) return { result: "missing" as const, previousMinor: 0 };
      if (o.status === "pending" || o.status === "expired") throw new Error("The order has not been paid.");
      const previousMinor = o.refundedMinor;
      if (refundedMinor <= previousMinor) return { result: "unchanged" as const, previousMinor };
      const full = refundedMinor >= o.amountMinor;
      o.refundedMinor = Math.min(refundedMinor, o.amountMinor);
      o.refundedAt = now();
      o.status = full ? "refunded" : o.status === "failed" ? "failed" : "partially_refunded";
      for (const p of state.projects.filter((p) => p.orderId === orderId)) {
        if (full) p.status = "revoked";
        else p.designsTotal = p.designsUsed;
      }
      return { result: full ? ("refunded" as const) : ("partially_refunded" as const), previousMinor };
    },
    async setProjectStatusForOrder(orderId, status, onlyIfPaid) {
      const o = order(orderId);
      if (o === null || (onlyIfPaid && o.status !== "paid" && o.status !== "partially_refunded")) return false;
      const matching = state.projects.filter((p) => p.orderId === orderId);
      for (const p of matching) p.status = status;
      return matching.length > 0;
    },

    async listProjects(userId) {
      return clone(newestFirst(state.projects.filter((p) => p.userId === userId)));
    },
    async getProject(userId, projectId) {
      const p = project(projectId);
      return p !== null && p.userId === userId ? clone(p) : null;
    },
    async getProjectForDesign(designId) {
      const projectId = state.designs.get(designId)?.projectId ?? null;
      return projectId === null ? null : clone(project(projectId));
    },
    async isOwnPreview(userId, designId) {
      const design = state.designs.get(designId);
      return design !== undefined && design.userId === userId && design.preview && design.projectId === null;
    },
    async checkProject(userId, projectId, room) {
      return check(project(projectId), userId, room.trim());
    },
    async attachDesign(projectId, userId, designId, room) {
      return attach(projectId, userId, designId, room);
    },
    async chooseDesign(userId, projectId, room, designId) {
      const p = project(projectId);
      const design = state.designs.get(designId);
      const slot = p?.rooms.find((r) => r.room === room);
      if (p === null || p.userId !== userId || slot === undefined) return false;
      if (design === undefined || design.projectId !== projectId || design.room !== room) return false;
      slot.chosenDesignId = designId;
      return true;
    },
  };
}
