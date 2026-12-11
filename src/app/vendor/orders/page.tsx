import type { Metadata } from "next";
import Link from "next/link";
import { ExportLink } from "@/components/dashboard/export-link";
import { Pager } from "@/components/dashboard/pager";
import { PageHeader } from "@/components/dashboard/shell";
import { VendorOrdersTable } from "@/components/dashboard/vendor-orders-table";
import { requireVendor } from "@/lib/auth/guards";
import { listVendorOrdersPage } from "@/lib/data/vendor";
import { findView, orderListHref, VENDOR_ORDER_VIEWS } from "@/lib/domain/order-views";
import { parsePage } from "@/lib/domain/paging";

export const metadata: Metadata = { title: "Orders" };

const BASE = "/vendor/orders";

interface PageProps {
  searchParams: Promise<{ view?: string; page?: string }>;
}

export default async function VendorOrdersPage({ searchParams }: PageProps) {
  const { vendor } = await requireVendor();
  const params = await searchParams;
  const active = findView(VENDOR_ORDER_VIEWS, params.view);
  const { rows, window } = await listVendorOrdersPage(vendor.id, active.statuses, parsePage(params.page));
  const exportHref = active.key === "all" ? `${BASE}/export` : `${BASE}/export?view=${active.key}`;
  return (
    <>
      <PageHeader eyebrow="Fulfilment" title="Orders" action={window.total > 0 ? <ExportLink href={exportHref} /> : null} />
      <nav aria-label="Filter orders" className="mb-5 flex flex-wrap gap-2">
        {VENDOR_ORDER_VIEWS.map((v) => (
          <Link key={v.key} href={orderListHref(BASE, v.key)} aria-current={v.key === active.key ? "page" : undefined} className={`chip ${v.key === active.key ? "chip-active" : ""}`}>
            {v.label}
          </Link>
        ))}
      </nav>
      <VendorOrdersTable rows={rows} emptyText="No orders in this view." />
      <Pager window={window} noun="orders" hrefFor={(page) => orderListHref(BASE, active.key, page)} />
    </>
  );
}
