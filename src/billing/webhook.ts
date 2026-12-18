import type { Locale } from "@/i18n/locales";
import type { Mailer } from "@/email/mailer";
import { orderReadyEmail, refundEmail } from "@/email/messages";
import type { BillingEvent } from "./gateway";
import { PACKAGE_NAMES } from "./packages";
import type { BillingSource, Order } from "./source";

type Deps = { source: BillingSource; mailer: Mailer; siteUrl: string };

/** The language of an order's emails: the one the customer ordered in. */
function emailLocale(order: Order): Locale {
  return order.locale;
}

/** An email never blocks or undoes a change to an order: a failure is logged. */
async function sendQuietly(send: () => Promise<void>): Promise<void> {
  try {
    await send();
  } catch {
    console.error("[billing] an email could not be sent");
  }
}

async function orderForPayment(source: BillingSource, paymentIntent: string): Promise<Order> {
  const order = await source.findOrderByPaymentIntent(paymentIntent);
  if (order === null) {
    // The payment intent is stored when the checkout completes. A refund or
    // a dispute can arrive first; failing makes Stripe deliver it again.
    throw new Error("No order has this payment yet.");
  }
  return order;
}

/**
 * Acts on one verified Stripe event. Every state change is one database
 * function, so a repeated or concurrent delivery changes nothing twice.
 * The event is marked processed only once it has been handled; if this
 * throws, the route answers 500 and Stripe tries again.
 */
export async function handleBillingEvent(event: BillingEvent, deps: Deps): Promise<void> {
  const { source, mailer, siteUrl } = deps;
  if ((await source.recordEvent(event.id, event.type)) === "processed") {
    return;
  }

  switch (event.type) {
    case "checkout.completed":
    case "checkout.async_succeeded": {
      if (!event.paid || event.orderId === null) {
        break;
      }
      if (event.paymentIntent !== null) {
        await source.setOrderPaymentIntent(event.orderId, event.paymentIntent);
      }
      const result = await source.fulfilOrder({
        orderId: event.orderId,
        sessionId: event.sessionId,
        paymentIntent: event.paymentIntent,
        amountMinor: event.amountMinor,
        currency: event.currency,
      });
      if (result === "mismatch" || result === "missing") {
        console.error(`[billing] checkout ${event.sessionId} could not fulfil its order: ${result}`);
      }
      if (result === "fulfilled") {
        const order = await source.getOrder(event.orderId);
        if (order !== null) {
          const locale = emailLocale(order);
          await sendQuietly(() =>
            mailer.send({
              to: order.customerEmail,
              ...orderReadyEmail(locale, {
                packageName: PACKAGE_NAMES[order.packageCode],
                amountMinor: order.amountMinor,
                currency: order.currency,
                projectUrl: `${siteUrl}/${locale}/account/orders/${order.id}`,
              }),
            }),
          );
        }
      }
      break;
    }
    case "checkout.expired":
      if (event.orderId !== null) await source.markOrder(event.orderId, "expired");
      break;
    case "checkout.async_failed":
      if (event.orderId !== null) await source.markOrder(event.orderId, "failed");
      break;
    case "charge.refunded": {
      const order = await orderForPayment(source, event.paymentIntent);
      const { result, previousMinor } = await source.recordRefund(order.id, event.amountRefundedMinor);
      if (result === "refunded" || result === "partially_refunded") {
        await sendQuietly(() =>
          mailer.send({
            to: order.customerEmail,
            ...refundEmail(emailLocale(order), {
              amountMinor: Math.min(event.amountRefundedMinor, order.amountMinor) - previousMinor,
              currency: order.currency,
              fullRefund: result === "refunded",
            }),
          }),
        );
      }
      break;
    }
    case "dispute.created": {
      const order = await orderForPayment(source, event.paymentIntent);
      await source.setProjectStatusForOrder(order.id, "revoked", false);
      console.error(`[billing] order ${order.id} is disputed; its project is revoked`);
      break;
    }
    case "dispute.closed": {
      const order = await orderForPayment(source, event.paymentIntent);
      if (event.won) {
        await source.setProjectStatusForOrder(order.id, "active", true);
      }
      break;
    }
    case "ignored":
      break;
  }

  await source.markEventProcessed(event.id);
}
