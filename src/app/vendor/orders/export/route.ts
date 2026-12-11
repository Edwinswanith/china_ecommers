import { requireVendor } from "@/lib/auth/guards";
import { listVendorOrders } from "@/lib/data/vendor";
import { minorToDecimal, toCsv } from "@/lib/domain/csv";
import { FULFILLMENT_LABELS } from "@/lib/domain/fulfillment";
import { findView, VENDOR_ORDER_VIEWS } from "@/lib/domain/order-views";
import { csvResponse } from "@/lib/http/csv-response";

export const dynamic = "force-dynamic";

const EXPORT_LIMIT = 10_000;
const HEADERS = ["Order", "Placed at", "Items", "Units", "City", "State", "Value", "Currency", "Status", "Carrier", "Tracking number"];

/** Only the signed-in vendor's own shipments: the vendor id comes from the session, never the URL. */
export async function GET(request: Request): Promise<Response> {
  const { vendor } = await requireVendor();
  const view = findView(VENDOR_ORDER_VIEWS, new URL(request.url).searchParams.get("view"));
  const rows = await listVendorOrders(vendor.id, view.statuses, EXPORT_LIMIT + 1);
  const shown = rows.slice(0, EXPORT_LIMIT);
  const body = toCsv(
    HEADERS,
    shown.map((row) => [
      row.order.number,
      row.order.createdAt,
      row.items.map((i) => `${i.name} × ${i.quantity}`).join("; "),
      row.items.reduce((sum, i) => sum + i.quantity, 0),
      row.order.shippingAddress.city,
      row.order.shippingAddress.state,
      minorToDecimal(row.subtotalMinor),
      row.order.currency,
      FULFILLMENT_LABELS[row.status],
      row.carrier,
      row.trackingNumber,
    ]),
  );
  return csvResponse(view.key === "all" ? "vendor orders" : `vendor orders ${view.key}`, body, rows.length > EXPORT_LIMIT ? { "X-Export-Truncated": "true" } : {});
}
