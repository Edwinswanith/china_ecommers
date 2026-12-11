"use server";

import { getProductsByIds, type ProductListing } from "@/lib/data/catalog";
import { listRecommendations } from "@/lib/data/merchandising";
import { settleWithin } from "@/lib/resilience";

/** Suggestions are optional; past this the cart drawer and cart page simply show none. */
const SUGGESTION_TIMEOUT_MS = 1500;
import type { RecommendationReason } from "@/lib/domain/recommendations";

/** The small product summary that browser-side lists show. */
export interface ProductTile {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly image: string | null;
  readonly priceMinor: number;
  readonly compareAtMinor: number | null;
  readonly currency: string;
  readonly stock: number;
  readonly categoryName: string;
  readonly reason?: RecommendationReason;
}

const MAX_IDS = 50;
const MAX_RESULTS = 8;
const ID_PATTERN = /^[0-9a-f-]{36}$/i;

/** Only well-formed product ids from the browser, at most MAX_IDS of them. */
function cleanIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && ID_PATTERN.test(id)))].slice(0, MAX_IDS);
}

const toTile = (product: ProductListing, reason?: RecommendationReason): ProductTile => ({
  id: product.id,
  slug: product.slug,
  name: product.name,
  image: product.images[0] ?? null,
  priceMinor: product.priceMinor,
  compareAtMinor: product.compareAtMinor,
  currency: product.currency,
  stock: product.stock,
  categoryName: product.category.name,
  ...(reason ? { reason } : {}),
});

/** Suggestions for what is in a cart (or best sellers when it is empty). */
export async function loadRecommendations(productIds: unknown, limit: unknown): Promise<ProductTile[]> {
  const count = typeof limit === "number" && Number.isInteger(limit) ? Math.min(Math.max(limit, 1), MAX_RESULTS) : 4;
  const picks = await settleWithin(listRecommendations(cleanIds(productIds), count), SUGGESTION_TIMEOUT_MS, [], "Cart suggestions");
  return picks.map((pick) => toTile(pick.product, pick.reason));
}

/** Summaries for products the browser remembers (e.g. recently viewed), in the order asked. */
export async function loadProductTiles(productIds: unknown): Promise<ProductTile[]> {
  const ids = cleanIds(productIds);
  const byId = new Map((await getProductsByIds(ids)).map((product) => [product.id, product]));
  return ids.flatMap((id) => {
    const product = byId.get(id);
    return product ? [toTile(product)] : [];
  });
}
