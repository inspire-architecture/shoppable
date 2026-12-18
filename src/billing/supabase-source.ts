import type { SupabaseClient } from "@supabase/supabase-js";
import type { Currency } from "@/designs/types";
import type { PackagePrice } from "./offers";
import { isPackageCode, PACKAGE_CODES, type PackageCode } from "./packages";
import type {
  AttachResult,
  BillingSource,
  CheckResult,
  FulfilResult,
  Order,
  OrderStatus,
  Project,
  RefundResult,
} from "./source";

// The billing records in the Supabase project. `service` is the client with
// the service-role key: the billing tables are closed to every other role.
// The changes that must be atomic are the database functions of
// migrations/0003_payments.sql, called through rpc.
//
// Errors thrown here carry a fixed message; a database message is never
// passed on.

type Row = Record<string, unknown>;
type Answer = { data: unknown; error: unknown };

const READ_FAILED = "The billing records could not be read.";
const WRITE_FAILED = "The billing records could not be written.";

const ORDER_COLUMNS =
  "id, user_id, customer_email, package_code, currency, locale, amount_minor, design_id, status, refunded_minor, " +
  "consent_at, consent_version, stripe_session_id, stripe_payment_intent, created_at, paid_at, refunded_at";
const PROJECT_COLUMNS =
  "id, user_id, order_id, package_code, name, designs_total, designs_used, rooms_total, budget_breakdown, " +
  "home_list, status, created_at, project_rooms(room, chosen_design_id)";
const PRICE_COLUMNS = "package_code, currency, amount_minor, active, updated_at, updated_by";

const ORDER_STATUSES: readonly OrderStatus[] = ["pending", "paid", "expired", "failed", "refunded", "partially_refunded"];

function read(answer: Answer): unknown {
  if (answer.error) throw new Error(READ_FAILED);
  return answer.data;
}

function written(answer: Answer): unknown {
  if (answer.error) throw new Error(WRITE_FAILED);
  return answer.data;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) return value as T;
  throw new Error(WRITE_FAILED);
}

const text = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const int = (value: unknown): number => {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(READ_FAILED);
  return parsed;
};
const iso = (value: unknown): string | null => {
  const raw = text(value);
  const time = raw === null ? Number.NaN : Date.parse(raw);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};
const packageCode = (value: unknown): PackageCode => {
  if (!isPackageCode(value)) throw new Error(READ_FAILED);
  return value;
};
const currency = (value: unknown): Currency => {
  if (value !== "GBP" && value !== "EUR") throw new Error(READ_FAILED);
  return value;
};

function toOrder(row: Row): Order {
  const status = row.status;
  if (!(ORDER_STATUSES as readonly unknown[]).includes(status)) throw new Error(READ_FAILED);
  return {
    id: String(row.id),
    userId: text(row.user_id),
    customerEmail: String(row.customer_email ?? ""),
    packageCode: packageCode(row.package_code),
    currency: currency(row.currency),
    locale: row.locale === "de" ? "de" : "en",
    amountMinor: int(row.amount_minor),
    designId: text(row.design_id),
    status: status as OrderStatus,
    refundedMinor: int(row.refunded_minor ?? 0),
    consentAt: iso(row.consent_at) ?? "",
    consentVersion: String(row.consent_version ?? ""),
    stripeSessionId: text(row.stripe_session_id),
    stripePaymentIntent: text(row.stripe_payment_intent),
    createdAt: iso(row.created_at) ?? "",
    paidAt: iso(row.paid_at),
    refundedAt: iso(row.refunded_at),
  };
}

function toProject(row: Row): Project {
  const rooms = Array.isArray(row.project_rooms) ? (row.project_rooms as Row[]) : [];
  return {
    id: String(row.id),
    userId: text(row.user_id),
    orderId: String(row.order_id),
    packageCode: packageCode(row.package_code),
    name: String(row.name ?? ""),
    designsTotal: int(row.designs_total),
    designsUsed: int(row.designs_used),
    roomsTotal: int(row.rooms_total),
    budgetBreakdown: row.budget_breakdown === true,
    homeList: row.home_list === true,
    status: row.status === "active" ? "active" : "revoked",
    createdAt: iso(row.created_at) ?? "",
    rooms: rooms
      .map((r) => ({ room: String(r.room), chosenDesignId: text(r.chosen_design_id) }))
      .sort((a, b) => a.room.localeCompare(b.room)),
  };
}

function toPrice(row: Row): PackagePrice {
  return {
    packageCode: packageCode(row.package_code),
    currency: currency(row.currency),
    amountMinor: int(row.amount_minor),
    active: row.active === true,
    updatedAt: iso(row.updated_at) ?? "",
    updatedBy: text(row.updated_by),
  };
}

const rows = (data: unknown): Row[] => (Array.isArray(data) ? (data as Row[]) : []);
const maybeRow = (data: unknown): Row | null => (data !== null && typeof data === "object" ? (data as Row) : null);

export function supabaseBillingSource(service: SupabaseClient): BillingSource {
  const orders = () => service.from("orders");
  const projects = () => service.from("projects");

  async function oneOrder(filters: [string, string][]): Promise<Order | null> {
    let query = orders().select(ORDER_COLUMNS);
    for (const [column, value] of filters) query = query.eq(column, value);
    const row = maybeRow(read(await query.maybeSingle()));
    return row === null ? null : toOrder(row);
  }

  async function oneProject(filters: [string, string][]): Promise<Project | null> {
    let query = projects().select(PROJECT_COLUMNS);
    for (const [column, value] of filters) query = query.eq(column, value);
    const row = maybeRow(read(await query.maybeSingle()));
    return row === null ? null : toProject(row);
  }

  async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
    return written(await service.rpc(name, args));
  }

  return {
    async listPrices() {
      const prices = rows(read(await service.from("package_prices").select(PRICE_COLUMNS))).map(toPrice);
      return prices.sort(
        (a, b) =>
          PACKAGE_CODES.indexOf(a.packageCode) - PACKAGE_CODES.indexOf(b.packageCode) ||
          a.currency.localeCompare(b.currency),
      );
    },
    async setPrice({ packageCode: code, currency: cur, amountMinor, active, updatedBy }) {
      written(
        await service.from("package_prices").upsert(
          {
            package_code: code,
            currency: cur,
            amount_minor: amountMinor,
            active,
            updated_by: updatedBy,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "package_code,currency" },
        ),
      );
    },

    async createOrder(order) {
      const row = maybeRow(
        written(
          await orders()
            .insert({
              user_id: order.userId,
              customer_email: order.customerEmail,
              package_code: order.packageCode,
              currency: order.currency,
              locale: order.locale,
              amount_minor: order.amountMinor,
              design_id: order.designId,
              consent_at: order.consentAt,
              consent_version: order.consentVersion,
            })
            .select(ORDER_COLUMNS)
            .single(),
        ),
      );
      if (row === null) throw new Error(WRITE_FAILED);
      return toOrder(row);
    },
    async setOrderSession(orderId, sessionId) {
      written(await orders().update({ stripe_session_id: sessionId }).eq("id", orderId));
    },
    async setOrderPaymentIntent(orderId, paymentIntent) {
      written(
        await orders().update({ stripe_payment_intent: paymentIntent }).eq("id", orderId).is("stripe_payment_intent", null),
      );
    },
    getOrder: (orderId) => oneOrder([["id", orderId]]),
    getOrderForUser: (userId, orderId) =>
      oneOrder([
        ["id", orderId],
        ["user_id", userId],
      ]),
    findOrderByPaymentIntent: (paymentIntent) => oneOrder([["stripe_payment_intent", paymentIntent]]),
    async listOrders(userId) {
      const data = read(
        await orders().select(ORDER_COLUMNS).eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
      );
      return rows(data).map(toOrder);
    },
    async listAllOrders({ limit, before }) {
      let query = orders().select(ORDER_COLUMNS);
      if (before !== null) query = query.lt("created_at", before);
      return rows(read(await query.order("created_at", { ascending: false }).limit(limit))).map(toOrder);
    },
    async markOrder(orderId, to) {
      const data = written(await orders().update({ status: to }).eq("id", orderId).eq("status", "pending").select("id"));
      return rows(data).length > 0;
    },

    async recordEvent(id, type) {
      written(await service.from("stripe_events").upsert({ id, type }, { onConflict: "id", ignoreDuplicates: true }));
      const row = maybeRow(read(await service.from("stripe_events").select("processed_at").eq("id", id).maybeSingle()));
      return row !== null && text(row.processed_at) !== null ? "processed" : "new";
    },
    async markEventProcessed(id) {
      written(await service.from("stripe_events").update({ processed_at: new Date().toISOString() }).eq("id", id));
    },

    async fulfilOrder({ orderId, sessionId, paymentIntent, amountMinor, currency: cur }) {
      const result = await call("fulfil_order", {
        p_order: orderId,
        p_session: sessionId,
        p_intent: paymentIntent,
        p_amount: amountMinor,
        p_currency: cur,
      });
      return oneOf<FulfilResult>(result, ["missing", "already", "mismatch", "fulfilled"]);
    },
    async recordRefund(orderId, refundedMinor) {
      const rows = await call("record_refund", { p_order: orderId, p_refunded: refundedMinor });
      const row = (Array.isArray(rows) ? rows[0] : rows) as { result?: unknown; previous_minor?: unknown } | undefined;
      const previousMinor = Number(row?.previous_minor);
      if (!Number.isSafeInteger(previousMinor)) {
        throw new Error("The billing records could not be read.");
      }
      return {
        result: oneOf<RefundResult>(row?.result, ["missing", "unchanged", "refunded", "partially_refunded"]),
        previousMinor,
      };
    },
    async setProjectStatusForOrder(orderId, status, onlyIfPaid) {
      const result = await call("set_project_status", { p_order: orderId, p_status: status, p_only_if_paid: onlyIfPaid });
      return result === true;
    },

    async listProjects(userId) {
      const data = read(
        await projects().select(PROJECT_COLUMNS).eq("user_id", userId).order("created_at", { ascending: false }),
      );
      return rows(data).map(toProject);
    },
    getProject: (userId, projectId) =>
      oneProject([
        ["id", projectId],
        ["user_id", userId],
      ]),
    async getProjectForDesign(designId) {
      const row = maybeRow(read(await service.from("designs").select("project_id").eq("id", designId).maybeSingle()));
      const projectId = row === null ? null : text(row.project_id);
      return projectId === null ? null : oneProject([["id", projectId]]);
    },
    async isOwnPreview(userId, designId) {
      const row = maybeRow(
        read(
          await service
            .from("designs")
            .select("id")
            .eq("id", designId)
            .eq("user_id", userId)
            .eq("preview", true)
            .is("project_id", null)
            .maybeSingle(),
        ),
      );
      return row !== null;
    },
    async checkProject(userId, projectId, room) {
      const result = await call("check_project", { p_project: projectId, p_user: userId, p_room: room });
      return oneOf<CheckResult>(result, ["ok", "used-up", "rooms", "unavailable"]);
    },
    async attachDesign(projectId, userId, designId, room) {
      const result = await call("attach_design", { p_project: projectId, p_user: userId, p_design: designId, p_room: room });
      return oneOf<AttachResult>(result, ["ok", "used-up", "rooms", "unavailable", "no-design"]);
    },
    async chooseDesign(userId, projectId, room, designId) {
      const owned = maybeRow(
        read(await projects().select("id").eq("id", projectId).eq("user_id", userId).maybeSingle()),
      );
      if (owned === null) return false;
      const design = maybeRow(
        read(
          await service
            .from("designs")
            .select("id")
            .eq("id", designId)
            .eq("project_id", projectId)
            .eq("room", room)
            .maybeSingle(),
        ),
      );
      if (design === null) return false;
      const data = written(
        await service
          .from("project_rooms")
          .update({ chosen_design_id: designId })
          .eq("project_id", projectId)
          .eq("room", room)
          .select("room"),
      );
      return rows(data).length > 0;
    },
  };
}
