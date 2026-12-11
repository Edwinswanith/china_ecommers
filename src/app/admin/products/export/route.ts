import { requireAdmin } from "@/lib/auth/guards";
import { listAllProducts } from "@/lib/data/admin";
import { getAdminScope } from "@/lib/data/admin-scope";
import { minorToDecimal, toCsv } from "@/lib/domain/csv";
import { csvResponse } from "@/lib/http/csv-response";

export const dynamic = "force-dynamic";

const HEADERS = ["Product", "Vendor", "Collection", "Listed", "Price", "Currency", "Stock", "Status"];
const STATUS_LABELS = { active: "Live", draft: "Draft", archived: "Removed" } as const;

export async function GET(): Promise<Response> {
  await requireAdmin();
  const { resolved } = await getAdminScope();
  const products = await listAllProducts(resolved);
  const body = toCsv(
    HEADERS,
    products.map((p) => [p.name, p.vendorName, p.categoryName, p.createdAt, minorToDecimal(p.priceMinor), p.currency, p.stock, STATUS_LABELS[p.status]]),
  );
  return csvResponse("products", body);
}
