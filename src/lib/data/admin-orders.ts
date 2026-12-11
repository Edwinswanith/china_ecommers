import "server-only";
import { fromDoc, getDb } from "@/lib/db/client";
import type { Order } from "@/lib/db/schema";
import { rollupOrderStatus, type OrderStatus } from "@/lib/domain/fulfillment";
import type { OrderView } from "@/lib/domain/order-views";
import { pageWindow, type PageWindow } from "@/lib/domain/paging";
import { enrichOrders, type AdminOrderRow } from "./admin";
import { UNSCOPED, vendorMatch, type ResolvedScope } from "./admin-scope";
import { groupBy } from "./group";

/** The most rows one download may hold. Far above today's volume; stops a runaway export. */
export const ORDER_EXPORT_LIMIT = 10_000;

interface IndexedOrder {
  readonly id: string;
  readonly status: OrderStatus;
}

/**
 * Every order in scope with its rolled-up status, newest first. Reads only ids
 * and statuses, so filtering and counting the tabs stays cheap; full rows are
 * loaded for one page at a time.
 */
async function orderStatusIndex(scope: ResolvedScope): Promise<IndexedOrder[]> {
  const db = await getDb();
  const shipmentDocs = await db.vendorOrders.find(vendorMatch(scope), { projection: { orderId: 1, status: 1 } }).toArray();
  const byOrder = groupBy(shipmentDocs, (s) => s.orderId);
  const filter = {
    ...(scope.market ? { marketCountry: scope.market } : {}),
    // A vendor scope keeps only orders with at least one of those vendors' shipments.
    ...(scope.vendorIds ? { _id: { $in: [...byOrder.keys()] } } : {}),
  };
  const orders = await db.orders.find(filter, { projection: { _id: 1 } }).sort({ createdAt: -1, _id: 1 }).toArray();
  return orders.map((order) => ({ id: order._id, status: rollupOrderStatus((byOrder.get(order._id) ?? []).map((s) => s.status)) }));
}

const inView = (view: OrderView<OrderStatus>) => (order: IndexedOrder): boolean => !view.statuses || view.statuses.includes(order.status);

async function loadRows(ids: readonly string[], scope: ResolvedScope): Promise<AdminOrderRow[]> {
  if (ids.length === 0) return [];
  const db = await getDb();
  const docs = await db.orders.find({ _id: { $in: [...ids] } }).toArray();
  const byIdMap = new Map(docs.map((doc) => [doc._id, fromDoc<Order>(doc)]));
  // Keep the index's newest-first order rather than whatever order $in returns.
  const orders = ids.flatMap((id) => byIdMap.get(id) ?? []);
  return enrichOrders(orders, scope);
}

export interface AdminOrdersPage {
  readonly rows: AdminOrderRow[];
  readonly window: PageWindow;
  /** How many orders each tab holds, keyed by view key. */
  readonly counts: Readonly<Record<string, number>>;
}

export async function listAdminOrdersPage(views: readonly OrderView<OrderStatus>[], active: OrderView<OrderStatus>, page: number, scope: ResolvedScope = UNSCOPED): Promise<AdminOrdersPage> {
  const index = await orderStatusIndex(scope);
  const counts = Object.fromEntries(views.map((view) => [view.key, index.filter(inView(view)).length]));
  const matching = index.filter(inView(active));
  const window = pageWindow(matching.length, page);
  const rows = await loadRows(matching.slice(window.skip, window.skip + window.limit).map((o) => o.id), scope);
  return { rows, window, counts };
}

/** Every order in one tab, for download. `truncated` is true if the limit cut it short. */
export async function listAdminOrdersForExport(active: OrderView<OrderStatus>, scope: ResolvedScope = UNSCOPED): Promise<{ rows: AdminOrderRow[]; truncated: boolean }> {
  const matching = (await orderStatusIndex(scope)).filter(inView(active));
  const rows = await loadRows(matching.slice(0, ORDER_EXPORT_LIMIT).map((o) => o.id), scope);
  return { rows, truncated: matching.length > ORDER_EXPORT_LIMIT };
}
