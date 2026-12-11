import { requireAdmin } from "@/lib/auth/guards";
import { countryName } from "@/lib/config/markets";
import { listVendorSales } from "@/lib/data/admin";
import { getAdminScope } from "@/lib/data/admin-scope";
import { minorToDecimal, toCsv } from "@/lib/domain/csv";
import { csvResponse } from "@/lib/http/csv-response";

export const dynamic = "force-dynamic";

const HEADERS = ["Vendor", "Contact email", "City", "Country", "Joined", "Products", "Shipments", "Pending", "Delivered", "Sales (INR)", "Status"];

export async function GET(): Promise<Response> {
  await requireAdmin();
  const { resolved } = await getAdminScope();
  const vendors = await listVendorSales(resolved);
  const body = toCsv(
    HEADERS,
    vendors.map((v) => [v.name, v.contactEmail, v.city, countryName(v.countryCode), v.createdAt, v.productCount, v.shipmentCount, v.pendingCount, v.deliveredCount, minorToDecimal(v.revenueMinor), v.status]),
  );
  return csvResponse("vendors", body);
}
