import { requireAdmin } from "@/lib/auth/guards";
import { listAdminOrdersForExport } from "@/lib/data/admin-orders";
import { getAdminScope } from "@/lib/data/admin-scope";
import { minorToDecimal, toCsv } from "@/lib/domain/csv";
import { ORDER_STATUS_LABELS, rollupOrderStatus } from "@/lib/domain/fulfillment";
import { ADMIN_ORDER_VIEWS, findView } from "@/lib/domain/order-views";
import { csvResponse } from "@/lib/http/csv-response";

export const dynamic = "force-dynamic";

const HEADERS = ["Order", "Placed at", "Customer", "City", "Market", "Vendors", "Units", "Value shown", "Whole order total", "Currency", "Payment", "Status"];

/** The orders in the current tab and country filter, exactly as the Orders page lists them. */
export async function GET(request: Request): Promise<Response> {
  await requireAdmin();
  const view = findView(ADMIN_ORDER_VIEWS, new URL(request.url).searchParams.get("view"));
  const { resolved } = await getAdminScope();
  const { rows, truncated } = await listAdminOrdersForExport(view, resolved);
  const body = toCsv(
    HEADERS,
    rows.map((order) => [
      order.number,
      order.createdAt,
      order.customer.name,
      order.shippingAddress.city,
      order.marketCountry,
      order.vendorOrders.map((v) => v.vendor.name).join("; "),
      order.items.reduce((sum, item) => sum + item.quantity, 0),
      minorToDecimal(order.scopedTotalMinor),
      minorToDecimal(order.totalMinor),
      order.currency,
      order.paymentStatus,
      ORDER_STATUS_LABELS[rollupOrderStatus(order.vendorOrders.map((v) => v.status))],
    ]),
  );
  return csvResponse(view.key === "all" ? "orders" : `orders ${view.key}`, body, truncated ? { "X-Export-Truncated": "true" } : {});
}
