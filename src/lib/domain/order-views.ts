import type { FulfillmentStatus } from "@/lib/db/schema";
import { OPEN_STATUSES, type OrderStatus } from "./fulfillment";

/**
 * The filter tabs on the order lists. Shared by the pages and their CSV
 * exports so a download always contains exactly what the tab shows.
 */
export interface OrderView<S extends string> {
  readonly key: string;
  readonly label: string;
  /** Absent means every status. */
  readonly statuses?: readonly S[];
}

export const ADMIN_ORDER_VIEWS: readonly OrderView<OrderStatus>[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending", statuses: ["processing", "partially_shipped"] },
  { key: "shipped", label: "In transit", statuses: ["shipped"] },
  { key: "delivered", label: "Delivered", statuses: ["delivered"] },
  { key: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
];

export const VENDOR_ORDER_VIEWS: readonly OrderView<FulfillmentStatus>[] = [
  { key: "all", label: "All" },
  { key: "open", label: "Open", statuses: OPEN_STATUSES },
  { key: "shipped", label: "Shipped", statuses: ["shipped"] },
  { key: "delivered", label: "Delivered", statuses: ["delivered"] },
  { key: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
];

/** The view for a URL value; unknown values fall back to "all". */
export function findView<S extends string>(views: readonly OrderView<S>[], key: string | null | undefined): OrderView<S> {
  return views.find((view) => view.key === key) ?? views[0];
}

/** Link to one page of one view, keeping URLs short for the defaults. */
export function orderListHref(basePath: string, viewKey: string, page = 1): string {
  const params = new URLSearchParams();
  if (viewKey !== "all") params.set("view", viewKey);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}
