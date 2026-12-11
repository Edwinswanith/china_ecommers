import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import Link from "next/link";
import { AdminOrdersTable } from "@/components/dashboard/admin-orders-table";
import { ExportLink } from "@/components/dashboard/export-link";
import { Pager } from "@/components/dashboard/pager";
import { PageHeader } from "@/components/dashboard/shell";
import { countryName } from "@/lib/config/markets";
import { listAdminOrdersPage } from "@/lib/data/admin-orders";
import { getAdminScope } from "@/lib/data/admin-scope";
import { ADMIN_ORDER_VIEWS, findView, orderListHref } from "@/lib/domain/order-views";
import { parsePage } from "@/lib/domain/paging";
import { releaseExpiredHolds } from "@/lib/payments/events";

export const metadata: Metadata = { title: "Orders" };

const BASE = "/admin/orders";

interface PageProps {
  searchParams: Promise<{ view?: string; page?: string }>;
}

export default async function AdminOrdersPage({ searchParams }: PageProps) {
  await requireAdmin();
  const params = await searchParams;
  const active = findView(ADMIN_ORDER_VIEWS, params.view);
  const { scope, resolved, label } = await getAdminScope();
  await releaseExpiredHolds();
  const { rows, window, counts } = await listAdminOrdersPage(ADMIN_ORDER_VIEWS, active, parsePage(params.page), resolved);
  const exportHref = active.key === "all" ? `${BASE}/export` : `${BASE}/export?view=${active.key}`;
  return (
    <>
      <PageHeader eyebrow={label} title="Orders" action={counts[active.key] > 0 ? <ExportLink href={exportHref} /> : null} />
      <nav aria-label="Filter orders" className="mb-5 flex flex-wrap gap-2">
        {ADMIN_ORDER_VIEWS.map((v) => (
          <Link key={v.key} href={orderListHref(BASE, v.key)} aria-current={v.key === active.key ? "page" : undefined} className={`chip ${v.key === active.key ? "chip-active" : ""}`}>
            {v.label} · {counts[v.key] ?? 0}
          </Link>
        ))}
      </nav>
      {scope.vendorCountry ? (
        <p className="mb-4 max-w-2xl text-[14px] text-subtle">
          Orders with at least one item from a vendor in {countryName(scope.vendorCountry)}. Where an order also has items from other countries, only the {countryName(scope.vendorCountry)} part is shown and counted.
        </p>
      ) : null}
      <AdminOrdersTable rows={rows} />
      <Pager window={window} noun="orders" hrefFor={(page) => orderListHref(BASE, active.key, page)} />
    </>
  );
}
