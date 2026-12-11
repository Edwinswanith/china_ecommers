import "server-only";
import { cache } from "react";
import { getDb } from "@/lib/db/client";
import { chooseTrendingWindow, discountPercent, mergeRecommendations, rankCoPurchases, type RecommendationReason } from "@/lib/domain/recommendations";
import { getUnitsSoldByProduct } from "./analytics";
import { getProductsByIds, listProducts, type ProductListing } from "./catalog";
import { groupBy } from "./group";

/** How many top sellers wear a "Bestseller" badge. */
export const BESTSELLER_BADGES = 3;
/** Windows tried for "trending", shortest first. */
const TRENDING_WINDOWS = [14, 30, 90] as const;
const MIN_TRENDING_PRODUCTS = 3;
/** Recent orders read to find what is bought together; plenty for a curated catalogue. */
const CO_PURCHASE_ORDER_LIMIT = 500;
/** The window behind "N bought in the last 30 days". */
export const SOCIAL_PROOF_DAYS = 30;

export interface SalesSignals {
  /** The window the trending list is based on. */
  readonly trendingDays: number;
  /** Units sold per product in that window. */
  readonly trendingUnits: ReadonlyMap<string, number>;
  /** Units sold per product in the last SOCIAL_PROOF_DAYS days. */
  readonly recentUnits: ReadonlyMap<string, number>;
}

/** Sales counts used across the storefront. Read once per request. */
/** Used when sales figures can't be loaded: no badges or proof lines rather than a broken page. */
export const NO_SALES_SIGNALS: SalesSignals = { trendingDays: TRENDING_WINDOWS[0], trendingUnits: new Map(), recentUnits: new Map() };

export const getSalesSignals = cache(async (): Promise<SalesSignals> => {
  const counts = await Promise.all(TRENDING_WINDOWS.map((days) => getUnitsSoldByProduct(days)));
  const trendingDays = chooseTrendingWindow(
    TRENDING_WINDOWS.map((days, index) => ({ days, sellingProducts: counts[index].size })),
    MIN_TRENDING_PRODUCTS,
  );
  return {
    trendingDays,
    trendingUnits: counts[TRENDING_WINDOWS.indexOf(trendingDays as (typeof TRENDING_WINDOWS)[number])],
    recentUnits: counts[TRENDING_WINDOWS.indexOf(SOCIAL_PROOF_DAYS)],
  };
});

/** All visible products, read once per request. */
const getCatalogue = cache(() => listProducts({ sort: "newest" }));

const inStock = (product: ProductListing): boolean => product.stock > 0;

export interface TrendingProduct {
  readonly product: ProductListing;
  readonly units: number;
}

/** Best sellers by units sold in the trending window, in stock only. */
export async function listTrending(limit: number): Promise<{ readonly days: number; readonly items: TrendingProduct[] }> {
  const [signals, catalogue] = await Promise.all([getSalesSignals(), getCatalogue()]);
  const items = catalogue
    .filter(inStock)
    .map((product) => ({ product, units: signals.trendingUnits.get(product.id) ?? 0 }))
    .filter((item) => item.units > 0)
    .sort((a, b) => b.units - a.units || a.product.name.localeCompare(b.product.name))
    .slice(0, limit);
  return { days: signals.trendingDays, items };
}

/** Ids of the top sellers, for "Bestseller" badges. */
export async function bestsellerIds(count: number): Promise<ReadonlySet<string>> {
  const { items } = await listTrending(count);
  return new Set(items.map((item) => item.product.id));
}

/** In-stock products sold below their earlier price, biggest saving first. */
export async function listDeals(limit: number): Promise<ProductListing[]> {
  const catalogue = await getCatalogue();
  return catalogue
    .filter((product) => inStock(product) && discountPercent(product.priceMinor, product.compareAtMinor) > 0)
    .sort((a, b) => discountPercent(b.priceMinor, b.compareAtMinor) - discountPercent(a.priceMinor, a.compareAtMinor))
    .slice(0, limit);
}

/** What paid orders that contained any of the seeds also contained. */
async function coPurchasedIds(seeds: readonly string[]): Promise<string[]> {
  if (seeds.length === 0) return [];
  const db = await getDb();
  const orderIds = await db.orderItems.distinct("orderId", { productId: { $in: [...seeds] } });
  const paid = await db.orders
    .find({ _id: { $in: orderIds }, paymentStatus: "paid" }, { projection: { _id: 1 } })
    .sort({ createdAt: -1 })
    .limit(CO_PURCHASE_ORDER_LIMIT)
    .toArray();
  const items = await db.orderItems.find({ orderId: { $in: paid.map((order) => order._id) } }, { projection: { orderId: 1, productId: 1 } }).toArray();
  const baskets = [...groupBy(items, (item) => item.orderId).values()].map((lines) => lines.map((line) => line.productId));
  return rankCoPurchases(baskets, seeds).map((row) => row.productId);
}

export interface RecommendedProduct {
  readonly product: ProductListing;
  readonly reason: RecommendationReason;
}

/**
 * Suggestions for a product page or a cart: what other buyers added to the
 * same order first, then products from the same collections, then best sellers.
 * Never suggests a seed, an excluded product or anything out of stock.
 */
export async function listRecommendations(seeds: readonly string[], limit: number, exclude: readonly string[] = []): Promise<RecommendedProduct[]> {
  const [together, catalogue, trending, seedProducts] = await Promise.all([coPurchasedIds(seeds), getCatalogue(), listTrending(limit * 2), getProductsByIds(seeds)]);
  const byId = new Map(catalogue.filter(inStock).map((product) => [product.id, product]));
  const seedCategories = new Set(seedProducts.map((product) => product.categoryId));
  const picks = mergeRecommendations(
    [
      { reason: "bought-together", ids: together.filter((id) => byId.has(id)) },
      { reason: "similar", ids: catalogue.filter((product) => inStock(product) && seedCategories.has(product.categoryId)).map((product) => product.id) },
      { reason: "popular", ids: [...trending.items.map((item) => item.product.id), ...catalogue.filter(inStock).map((product) => product.id)] },
    ],
    new Set([...seeds, ...exclude]),
    limit,
  );
  return picks.flatMap((pick) => {
    const product = byId.get(pick.productId);
    return product ? [{ product, reason: pick.reason }] : [];
  });
}
