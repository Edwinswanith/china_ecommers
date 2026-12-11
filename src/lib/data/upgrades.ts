import "server-only";
import { byId, fromDoc, getDb } from "@/lib/db/client";
import type { ProductUpgrade } from "@/lib/db/schema";
import { upgradeOffer } from "@/lib/domain/upgrades";
import { getProductsByIds, type ProductListing } from "./catalog";

export interface UpgradeOfferView {
  readonly product: ProductListing;
  readonly benefit: string;
  readonly differenceMinor: number;
}

/** The approved upgrade to show on a product page, if it is live, in stock and dearer. */
export async function getUpgradeOffer(base: Pick<ProductListing, "id" | "priceMinor" | "currency">): Promise<UpgradeOfferView | null> {
  const db = await getDb();
  const link = await db.upgrades.findOne({ productId: base.id, status: "approved" });
  if (!link) return null;
  // Only visible products come back, so a removed upgrade or suspended vendor simply hides the offer.
  const [upgrade] = await getProductsByIds([link.upgradeId]);
  if (!upgrade) return null;
  const offer = upgradeOffer(base, { priceMinor: upgrade.priceMinor, currency: upgrade.currency, stock: upgrade.stock, live: true });
  return offer ? { product: upgrade, benefit: link.benefit, differenceMinor: offer.differenceMinor } : null;
}

export async function getUpgradeForProduct(productId: string, vendorId: string): Promise<ProductUpgrade | null> {
  const db = await getDb();
  const doc = await db.upgrades.findOne({ productId, vendorId });
  return doc ? fromDoc<ProductUpgrade>(doc) : null;
}

export interface PendingUpgrade {
  readonly id: string;
  readonly benefit: string;
  readonly createdAt: Date;
  readonly vendorName: string;
  readonly base: { readonly name: string; readonly slug: string; readonly priceMinor: number; readonly currency: string };
  readonly upgrade: { readonly name: string; readonly slug: string; readonly priceMinor: number };
}

export async function listPendingUpgrades(): Promise<PendingUpgrade[]> {
  const db = await getDb();
  const links = (await db.upgrades.find({ status: "pending" }).sort({ createdAt: 1 }).limit(100).toArray()).map((d) => fromDoc<ProductUpgrade>(d));
  const [products, vendors] = await Promise.all([
    byId(db.products, links.flatMap((l) => [l.productId, l.upgradeId])),
    byId(db.vendors, links.map((l) => l.vendorId)),
  ]);
  return links.flatMap((link): PendingUpgrade[] => {
    const base = products.get(link.productId);
    const upgrade = products.get(link.upgradeId);
    if (!base || !upgrade) return [];
    return [{
      id: link.id,
      benefit: link.benefit,
      createdAt: link.createdAt,
      vendorName: vendors.get(link.vendorId)?.name ?? "Vendor",
      base: { name: base.name, slug: base.slug, priceMinor: base.priceMinor, currency: base.currency },
      upgrade: { name: upgrade.name, slug: upgrade.slug, priceMinor: upgrade.priceMinor },
    }];
  });
}
