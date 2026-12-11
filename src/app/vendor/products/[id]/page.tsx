import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductForm } from "@/components/dashboard/product-form";
import { UpgradeEditor } from "@/components/dashboard/upgrade-editor";
import { PageHeader } from "@/components/dashboard/shell";
import { requireVendor } from "@/lib/auth/guards";
import { listCategories } from "@/lib/data/catalog";
import { getUpgradeForProduct } from "@/lib/data/upgrades";
import { getVendorProduct, listVendorProducts } from "@/lib/data/vendor";

export const metadata: Metadata = { title: "Edit product" };

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProductPage({ params }: PageProps) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [product, categories, ownProducts, upgrade] = await Promise.all([
    getVendorProduct(id, vendor.id),
    listCategories(),
    listVendorProducts(vendor.id),
    getUpgradeForProduct(id, vendor.id),
  ]);
  if (!product || product.status === "archived") notFound();
  const upgradeChoices = ownProducts
    .filter((p) => p.id !== product.id && p.status !== "archived" && p.currency === product.currency && p.priceMinor > product.priceMinor)
    .map((p) => ({ id: p.id, name: p.name, priceMinor: p.priceMinor, currency: p.currency }));
  return (
    <>
      <Link href="/vendor/products" className="inline-flex items-center gap-1 text-[14px] font-medium text-subtle transition-colors hover:text-fg">← Products</Link>
      <div className="mt-3"><PageHeader eyebrow="Edit product" title={product.name} /></div>
      <ProductForm categories={categories} product={product} vendorCountry={vendor.countryCode} hasBusinessAddress={Boolean(vendor.address?.trim())} />
      <UpgradeEditor productId={product.id} productPriceMinor={product.priceMinor} currency={product.currency} choices={upgradeChoices} current={upgrade} />
    </>
  );
}
