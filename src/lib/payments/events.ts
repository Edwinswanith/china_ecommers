import "server-only";
import { MongoServerError } from "mongodb";
import { recordPurchaseEvent } from "@/lib/data/events";
import { issueInvoicesForOrder } from "@/lib/data/invoices";
import { fromDoc, getDb, newId, withTransaction, type Db } from "@/lib/db/client";
import type { Order, OrderItem, PaymentAttempt } from "@/lib/db/schema";
import { decidePayment, type PaymentMethod } from "@/lib/domain/payments";

export interface PaymentEvent {
  readonly orderId: string;
  readonly provider: string;
  /** The provider's id for this payment. The same id twice means the same event twice. */
  readonly providerPaymentId: string;
  readonly outcome: "succeeded" | "failed";
  readonly method: PaymentMethod;
  readonly amountMinor: number;
  readonly failureReason: string | null;
}

export type PaymentEventResult = PaymentAttempt["result"] | "duplicate" | "not-found";

const DUPLICATE_KEY = 11000;

/**
 * Apply one payment event to its order, exactly once. The attempt is stored
 * first under the provider's unique payment id, so a repeated event (a retried
 * webhook, a double tap) is recognised and changes nothing.
 */
export async function applyPaymentEvent(event: PaymentEvent, now: Date = new Date()): Promise<PaymentEventResult> {
  const db = await getDb();
  const orderDoc = await db.orders.findOne({ _id: event.orderId });
  if (!orderDoc) return "not-found";
  const order = fromDoc<Order>(orderDoc);
  const decision = decidePayment({ paymentStatus: order.paymentStatus, holdExpiresAt: order.holdExpiresAt ?? null, totalMinor: order.totalMinor }, event, now);
  const result: PaymentAttempt["result"] = decision.kind === "confirm" ? "confirmed" : decision.kind === "record-failure" ? "failure-recorded" : decision.kind;

  try {
    const confirmed = await withTransaction(db, async (session) => {
      await db.paymentAttempts.insertOne(
        {
          _id: newId(),
          orderId: event.orderId,
          provider: event.provider,
          providerPaymentId: event.providerPaymentId,
          outcome: event.outcome,
          result,
          method: event.method,
          amountMinor: event.amountMinor,
          failureReason: event.failureReason,
          createdAt: now,
        },
        { session },
      );
      if (decision.kind !== "confirm") return false;
      // Guarded on "still pending and still held", so it cannot race the hold being released.
      const updated = await db.orders.updateOne(
        { _id: event.orderId, paymentStatus: "pending", holdExpiresAt: { $gt: now } },
        { $set: { paymentStatus: "paid", paidAt: now, paymentRef: event.providerPaymentId, holdExpiresAt: null } },
        { session },
      );
      if (updated.matchedCount === 0) throw new HoldLostError();
      // Only now do the sellers see the order.
      await db.vendorOrders.updateMany({ orderId: event.orderId }, { $set: { awaitingPayment: false, updatedAt: now } }, { session });
      return true;
    });
    if (confirmed) {
      await creditPurchase(db, order);
      // The payment stands even if this fails: the invoices are issued again the first time anyone opens them.
      await issueInvoicesForOrder(order.id).catch((error: unknown) => console.error("Issuing invoices failed; they will be issued when first opened", error));
    }
    return result;
  } catch (error: unknown) {
    if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return "duplicate";
    if (error instanceof HoldLostError) {
      // The hold ran out in the instant before payment confirmed: keep a record of the attempt.
      await db.paymentAttempts
        .insertOne({ _id: newId(), orderId: event.orderId, provider: event.provider, providerPaymentId: event.providerPaymentId, outcome: event.outcome, result: "expired", method: event.method, amountMinor: event.amountMinor, failureReason: event.failureReason, createdAt: now })
        .catch(() => undefined);
      return "expired";
    }
    throw error;
  }
}

class HoldLostError extends Error {}

/** The purchase analytics event, only for shoppers who allowed analytics when they ordered. */
async function creditPurchase(db: Db, order: Order): Promise<void> {
  if (!order.analyticsSessionId) return;
  const [items, shipments] = await Promise.all([
    db.orderItems.find({ orderId: order.id }).toArray(),
    db.vendorOrders.find({ orderId: order.id }, { projection: { vendorId: 1 } }).toArray(),
  ]);
  const sellerOf = new Map(shipments.map((s) => [s._id, s.vendorId]));
  await recordPurchaseEvent({
    sessionId: order.analyticsSessionId,
    orderId: order.id,
    currency: order.currency,
    items: items.map((doc) => fromDoc<OrderItem>(doc)).map((item) => ({ productId: item.productId, sellerId: sellerOf.get(item.vendorOrderId) ?? "", quantity: item.quantity, unitPriceMinor: item.unitPriceMinor })),
  });
}

/**
 * Release one order's hold: put its stock back on sale and cancel it. Only
 * acts on an order that is still unpaid, so it is safe to call more than once.
 */
export async function releaseHold(orderId: string, now: Date = new Date(), note = `Not paid within the time allowed, so the order was cancelled and the items went back on sale.`): Promise<boolean> {
  const db = await getDb();
  return withTransaction(db, async (session) => {
    const updated = await db.orders.updateOne({ _id: orderId, paymentStatus: "pending" }, { $set: { paymentStatus: "expired", holdExpiresAt: null } }, { session });
    if (updated.matchedCount === 0) return false;
    const items = await db.orderItems.find({ orderId }, { session }).toArray();
    for (const item of items) await db.products.updateOne({ _id: item.productId }, { $inc: { stock: item.quantity } }, { session });
    const shipments = await db.vendorOrders.find({ orderId }, { projection: { _id: 1 }, session }).toArray();
    await db.vendorOrders.updateMany({ orderId }, { $set: { status: "cancelled", updatedAt: now } }, { session });
    if (shipments.length > 0) {
      await db.fulfillmentEvents.insertMany(shipments.map((s) => ({ _id: newId(), vendorOrderId: s._id, status: "cancelled" as const, note, createdAt: now })), { session });
    }
    return true;
  });
}

/**
 * Release every hold that has run out. Called before stock matters (placing
 * an order, opening the cart or a payment page) and by the scheduled job, so
 * held stock never stays off sale for long.
 */
export async function releaseExpiredHolds(now: Date = new Date(), limit = 50): Promise<number> {
  const db = await getDb();
  const expired = await db.orders.find({ paymentStatus: "pending", holdExpiresAt: { $lte: now } }, { projection: { _id: 1 } }).limit(limit).toArray();
  let released = 0;
  for (const order of expired) if (await releaseHold(order._id, now)) released += 1;
  return released;
}
