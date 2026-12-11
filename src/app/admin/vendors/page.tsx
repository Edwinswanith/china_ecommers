import { requireAdmin } from "@/lib/auth/guards";
import type { Metadata } from "next";
import { ExportLink } from "@/components/dashboard/export-link";
import { PageHeader } from "@/components/dashboard/shell";
import { Badge } from "@/components/status-badge";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { setVendorStatusAction } from "@/lib/actions/admin";
import { countryName } from "@/lib/config/markets";
import { listVendorSales } from "@/lib/data/admin";
import { getAdminScope } from "@/lib/data/admin-scope";
import { formatMoney } from "@/lib/domain/money";
import { formatDate } from "@/lib/format";

const SUSPEND_REASONS = ["Policy violation", "Counterfeit or unsafe products", "Repeated late shipments", "Vendor asked to pause", "Other"] as const;

export const metadata: Metadata = { title: "Vendors" };

export default async function AdminVendorsPage() {
  await requireAdmin();
  const { scope, resolved } = await getAdminScope();
  const vendors = await listVendorSales(resolved);
  const salesNote = scope.customerCountry ? ` · sales to ${countryName(scope.customerCountry)} only` : "";
  const countries = new Set(vendors.map((v) => v.countryCode)).size;
  return (
    <>
      <PageHeader eyebrow={`${vendors.length} ${vendors.length === 1 ? "vendor" : "vendors"} · ${countries} ${countries === 1 ? "country" : "countries"}${salesNote}`} title="Vendors" action={vendors.length > 0 ? <ExportLink href="/admin/vendors/export" /> : null} />
      <div className="panel overflow-x-auto">
        <table className="data-table stack">
          <thead>
            <tr>
              <th>Vendor</th>
              <th>Location</th>
              <th>Joined</th>
              <th className="text-right">Products</th>
              <th className="text-right">Shipments</th>
              <th className="text-right">Pending</th>
              <th className="text-right">Sales</th>
              <th>Status</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {vendors.map((vendor) => {
              const suspended = vendor.status === "suspended";
              return (
                <tr key={vendor.id}>
                  <td data-primary className="min-w-[13rem]">
                    <span className="font-medium">{vendor.name}</span>
                    <span className="block text-[12.5px] text-subtle">{vendor.contactEmail}</span>
                  </td>
                  <td data-label="Location" className="whitespace-nowrap">{vendor.city}, {countryName(vendor.countryCode)}</td>
                  <td data-label="Joined" className="whitespace-nowrap text-subtle">{formatDate(vendor.createdAt)}</td>
                  <td data-label="Products" className="num text-right">{vendor.productCount}</td>
                  <td data-label="Shipments" className="num text-right">{vendor.shipmentCount}</td>
                  <td data-label="Pending" className={`num text-right ${vendor.pendingCount > 0 ? "font-bold text-amber-700" : ""}`}>{vendor.pendingCount}</td>
                  <td data-label="Sales" className="num text-right font-semibold">{formatMoney(vendor.revenueMinor, "INR")}</td>
                  <td data-label="Status">{suspended ? <Badge tone="signal">Suspended</Badge> : <Badge tone="ok">Active</Badge>}</td>
                  <td data-actions className="text-right">
                    {suspended ? (
                      <ConfirmAction action={setVendorStatusAction} fields={{ vendorId: vendor.id, status: "active" }} label="Reinstate" ariaLabel={`Reinstate ${vendor.name}`} doneMessage={`${vendor.name} reinstated. Their products are back on the store.`} />
                    ) : (
                      <ConfirmAction
                        action={setVendorStatusAction}
                        fields={{ vendorId: vendor.id, status: "suspended" }}
                        label="Suspend"
                        ariaLabel={`Suspend ${vendor.name}`}
                        confirm={{ question: "Hide all their products?", yes: "Yes, suspend", reasons: SUSPEND_REASONS }}
                        doneMessage={`${vendor.name} suspended. Their products are hidden.`}
                        undo={{ action: setVendorStatusAction, fields: { vendorId: vendor.id, status: "active" } }}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 max-w-2xl text-[14px] text-subtle">Suspending a vendor immediately hides all of their products from the store and blocks them from editing. Existing orders are not affected.</p>
    </>
  );
}
