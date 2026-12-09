/**
 * Merchandising rules: what to suggest next to a product or a cart.
 * Pure functions over plain data so every rule is testable.
 *
 * Every signal shown to shoppers is real: co-purchases come from paid orders,
 * "trending" from units actually sold, deals from a genuine earlier price.
 * Nothing here invents urgency or popularity.
 */

export type RecommendationReason = "bought-together" | "similar" | "popular";

export interface CoPurchase {
  readonly productId: string;
  /** Orders that contained a seed product and this one. */
  readonly orders: number;
}

/** Fewer than this many recent buyers and a "N bought" line would undersell the product. */
export const MIN_SOCIAL_PROOF = 3;

/** Products most often bought in the same order as any of the seeds, most frequent first. */
export function rankCoPurchases(baskets: ReadonlyArray<readonly string[]>, seeds: readonly string[]): CoPurchase[] {
  const seedSet = new Set(seeds);
  if (seedSet.size === 0) return [];
  const counts = new Map<string, number>();
  for (const basket of baskets) {
    const items = new Set(basket);
    if (![...items].some((id) => seedSet.has(id))) continue;
    for (const id of items) {
      if (!seedSet.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([productId, orders]) => ({ productId, orders }))
    .sort((a, b) => b.orders - a.orders || a.productId.localeCompare(b.productId));
}

export interface RecommendationSource {
  readonly reason: RecommendationReason;
  readonly ids: readonly string[];
}

export interface Recommendation {
  readonly productId: string;
  readonly reason: RecommendationReason;
}

/** Fill the list from each source in turn, best evidence first, without repeats or excluded products. */
export function mergeRecommendations(sources: readonly RecommendationSource[], exclude: ReadonlySet<string>, limit: number): Recommendation[] {
  const picked: Recommendation[] = [];
  const seen = new Set(exclude);
  for (const source of sources) {
    for (const productId of source.ids) {
      if (picked.length >= limit) return picked;
      if (seen.has(productId)) continue;
      seen.add(productId);
      picked.push({ productId, reason: source.reason });
    }
  }
  return picked;
}

/** Whole-percent saving against the earlier price; zero unless the price really went down. */
export function discountPercent(priceMinor: number, compareAtMinor: number | null): number {
  if (!compareAtMinor || compareAtMinor <= priceMinor) return 0;
  return Math.round((1 - priceMinor / compareAtMinor) * 100);
}

export interface WindowSales {
  readonly days: number;
  /** Products with at least one sale in the window. */
  readonly sellingProducts: number;
}

/** The shortest window with enough selling products to make a meaningful list; otherwise the longest. */
export function chooseTrendingWindow(windows: readonly WindowSales[], minimumProducts: number): number {
  const sorted = [...windows].sort((a, b) => a.days - b.days);
  return (sorted.find((window) => window.sellingProducts >= minimumProducts) ?? sorted[sorted.length - 1]).days;
}

/** "12 bought in the last 30 days", or null when the number is too small to help. */
export function socialProofLine(units: number, days: number): string | null {
  return units >= MIN_SOCIAL_PROOF ? `${units} bought in the last ${days} days` : null;
}
