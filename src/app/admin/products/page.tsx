import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import Link from "next/link";
import { PendingUpgrades } from "@/components/dashboard/pending-upgrades";
import { ExportLink } from "@/components/dashboard/export-link";
import { PageHeader } from "@/components/dashboard/shell";
import { ProductImage } from "@/components/product-image";
import { Badge } from "@/components/status-badge";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { setProductStatusAction } from "@/lib/actions/admin";
import { countryName } from "@/lib/config/markets";
import { listAllProducts } from "@/lib/data/admin";
import { getAdminScope } from "@/lib/data/admin-scope";
import { listPendingUpgrades } from "@/lib/data/upgrades";
import { formatMoney } from "@/lib/domain/money";
import { formatDate } from "@/lib/format";

const TAKEDOWN_REASONS = ["Prohibited or unsafe item", "Misleading listing", "Suspected counterfeit", "Pricing error", "Other"] as const;

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  await requireAdmin();
  const { scope, resolved } = await getAdminScope();
  const [products, pendingUpgrades] = await Promise.all([listAllProducts(resolved), listPendingUpgrades()]);
  const from = scope.vendorCountry ? ` · from vendors in ${countryName(scope.vendorCountry)}` : "";
  const live = products.filter((p) => p.status === "active").length;
  return (
    <>
      <PageHeader eyebrow={`${live} live · ${products.length} total${from}`} title="Products" action={products.length > 0 ? <ExportLink href="/admin/products/export" /> : null} />
      <PendingUpgrades items={pendingUpgrades} />
      <div className="panel overflow-x-auto">
        <table className="data-table stack">
          <thead>
            <tr>
              <th>Product</th>
              <th>Vendor</th>
              <th>Collection</th>
              <th>Listed</th>
              <th className="text-right">Price</th>
              <th className="text-right">Stock</th>
              <th>Status</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td data-primary className="min-w-[15rem]">
                  <div className="flex items-center gap-3">
                    <div className="w-11 shrink-0 overflow-hidden rounded-lg"><ProductImage src={product.image} alt="" sizes="44px" /></div>
                    {product.status === "active" ? (
                      <Link href={`/products/${product.slug}`} className="font-medium underline-offset-4 hover:underline">{product.name}</Link>
                    ) : (
                      <span className="font-medium">{product.name}</span>
                    )}
                  </div>
                </td>
                <td data-label="Vendor">{product.vendorName}</td>
                <td data-label="Collection" className="text-subtle">{product.categoryName}</td>
                <td data-label="Listed" className="whitespace-nowrap text-subtle">{formatDate(product.createdAt)}</td>
                <td data-label="Price" className="num text-right">{formatMoney(product.priceMinor, product.currency)}</td>
                <td data-label="Stock" className="num text-right">{product.stock}</td>
                <td data-label="Status">
                  {product.status === "active" ? <Badge tone="ok">Live</Badge> : product.status === "draft" ? <Badge tone="neutral">Draft</Badge> : <Badge tone="muted">Removed</Badge>}
                </td>
                <td data-actions className="text-right">
                  {product.status === "draft" ? null : product.status === "active" ? (
                    <ConfirmAction
                      action={setProductStatusAction}
                      fields={{ productId: product.id, status: "archived" }}
                      label="Take down"
                      ariaLabel={`Take down ${product.name}`}
                      confirm={{ question: "Remove from the store?", yes: "Yes, take down", reasons: TAKEDOWN_REASONS }}
                      doneMessage={`${product.name} taken down.`}
                      undo={{ action: setProductStatusAction, fields: { productId: product.id, status: "active" } }}
                    />
                  ) : (
                    <ConfirmAction action={setProductStatusAction} fields={{ productId: product.id, status: "active" }} label="Restore" ariaLabel={`Restore ${product.name}`} doneMessage={`${product.name} is live again.`} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 max-w-2xl text-[14px] text-subtle">Vendor products go live without approval. Use “Take down” to remove a listing that should not be on the store.</p>
    </>
  );
}
