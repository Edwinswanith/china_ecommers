import "server-only";
import { byId, fromDoc, getDb } from "@/lib/db/client";
import type { FulfillmentEvent, Order, OrderItem, VendorOrder } from "@/lib/db/schema";
import type { PurchaseRecord } from "@/lib/domain/reviews";
import { groupBy } from "./group";

/** A customer's orders, or the guest orders placed on this device. */
export async function listOrdersForViewer(viewer: OrderViewer) {
  const db = await getDb();
  const owners = [
    ...(viewer.customerId ? [{ customerId: viewer.customerId }] : []),
    ...(viewer.guestOrderIds.length > 0 ? [{ _id: { $in: [...viewer.guestOrderIds] }, customerId: null }] : []),
  ];
  if (owners.length === 0) return [];
  const orders = (await db.orders.find({ $or: owners }).sort({ createdAt: -1 }).toArray()).map((doc) => fromDoc<Order>(doc));
  const orderIds = orders.map((o) => o.id);
  const [shipmentDocs, itemDocs] = await Promise.all([
    db.vendorOrders.find({ orderId: { $in: orderIds } }).sort({ createdAt: 1, _id: 1 }).toArray(),
    db.orderItems.find({ orderId: { $in: orderIds } }).toArray(),
  ]);
  const shipments = groupBy(shipmentDocs, (s) => s.orderId);
  const items = groupBy(itemDocs.map((doc) => fromDoc<OrderItem>(doc)), (i) => i.orderId);
  return orders.map((order) => ({
    ...order,
    vendorOrders: (shipments.get(order.id) ?? []).map((s) => ({ id: s._id, status: s.status })),
    items: items.get(order.id) ?? [],
  }));
}

/** Who is looking: a signed-in customer, and/or the guest orders this device placed. */
export interface OrderViewer {
  readonly customerId: string | null;
  readonly guestOrderIds: readonly string[];
}

/** An order, only if it belongs to this customer or was placed as a guest on this device. */
export async function getOrderForViewer(orderId: string, viewer: OrderViewer) {
  const db = await getDb();
  const owners = [
    ...(viewer.customerId ? [{ _id: orderId, customerId: viewer.customerId }] : []),
    ...(viewer.guestOrderIds.includes(orderId) ? [{ _id: orderId, customerId: null }] : []),
  ];
  if (owners.length === 0) return null;
  const orderDoc = await db.orders.findOne({ $or: owners });
  if (!orderDoc) return null;
  const shipments = (await db.vendorOrders.find({ orderId }).sort({ createdAt: 1, _id: 1 }).toArray()).map((doc) => fromDoc<VendorOrder>(doc));
  const shipmentIds = shipments.map((s) => s.id);
  const [itemDocs, eventDocs, vendors] = await Promise.all([
    db.orderItems.find({ orderId }).toArray(),
    db.fulfillmentEvents.find({ vendorOrderId: { $in: shipmentIds } }).sort({ createdAt: 1 }).toArray(),
    byId(db.vendors, shipments.map((s) => s.vendorId)),
  ]);
  const products = await byId(db.products, itemDocs.map((i) => i.productId));
  const items = groupBy(itemDocs.map((doc) => fromDoc<OrderItem>(doc)), (i) => i.vendorOrderId);
  const events = groupBy(eventDocs.map((doc) => fromDoc<FulfillmentEvent>(doc)), (e) => e.vendorOrderId);

  return {
    ...fromDoc<Order>(orderDoc),
    vendorOrders: shipments.map((shipment) => {
      const vendor = vendors.get(shipment.vendorId);
      return {
        ...shipment,
        vendor: { name: vendor?.name ?? "Vendor", slug: vendor?.slug ?? "", countryCode: vendor?.countryCode ?? "", city: vendor?.city ?? "" },
        items: (items.get(shipment.id) ?? []).map((item) => ({ ...item, product: { slug: products.get(item.productId)?.slug ?? "" } })),
        events: events.get(shipment.id) ?? [],
      };
    }),
  };
}

export type CustomerOrder = NonNullable<Awaited<ReturnType<typeof getOrderForViewer>>>;

/** Everything needed to decide whether this user may review this product. */
export async function getReviewContext(
  userId: string,
  productId: string,
): Promise<{ purchases: PurchaseRecord[]; alreadyReviewed: boolean }> {
  const db = await getDb();
  // Only this user's own orders count.
  const [orderDocs, existing] = await Promise.all([
    db.orders.find({ customerId: userId }, { projection: { paymentStatus: 1 } }).toArray(),
    db.reviews.findOne({ userId, productId }, { projection: { _id: 1 } }),
  ]);
  const orders = new Map(orderDocs.map((o) => [o._id, o]));
  const itemDocs = await db.orderItems.find({ productId, orderId: { $in: [...orders.keys()] } }).toArray();
  const shipments = await byId(db.vendorOrders, itemDocs.map((i) => i.vendorOrderId));
  const purchases = itemDocs.flatMap((item): PurchaseRecord[] => {
    const order = orders.get(item.orderId);
    const shipment = shipments.get(item.vendorOrderId);
    if (!order || !shipment) return [];
    return [{ orderItemId: item._id, productId: item.productId, fulfillmentStatus: shipment.status, paid: order.paymentStatus === "paid" }];
  });
  return { purchases, alreadyReviewed: existing !== null };
}

/** True when this customer, or this device as a guest, placed the order. Cheap check for actions. */
export async function viewerOwnsOrder(orderId: string, viewer: OrderViewer): Promise<boolean> {
  const owners = [
    ...(viewer.customerId ? [{ _id: orderId, customerId: viewer.customerId }] : []),
    ...(viewer.guestOrderIds.includes(orderId) ? [{ _id: orderId, customerId: null }] : []),
  ];
  if (owners.length === 0) return false;
  const db = await getDb();
  return (await db.orders.countDocuments({ $or: owners }, { limit: 1 })) > 0;
}

/** The most recent failed payment attempt on an order, so the payment page can say why. */
export async function lastPaymentFailure(orderId: string): Promise<string | null> {
  const db = await getDb();
  const attempt = await db.paymentAttempts.find({ orderId, result: "failure-recorded" }).sort({ createdAt: -1 }).limit(1).next();
  return attempt?.failureReason ?? null;
}
