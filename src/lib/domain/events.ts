/**
 * The shopping events the store records (with consent) and how they are
 * summarised. Events never carry names, emails, phone numbers or addresses.
 */
export const EVENT_NAMES = [
  "search",
  "product_view",
  "rec_impression",
  "rec_click",
  "add_to_cart",
  "remove_from_cart",
  "begin_checkout",
  "purchase",
] as const;
export type EventName = (typeof EVENT_NAMES)[number];

/** Where on the store a product was shown. */
export const PLACEMENTS = [
  "home-trending",
  "home-deals",
  "home-new",
  "recently-viewed",
  "catalogue",
  "pdp-main",
  "pdp-bundle",
  "pdp-related",
  "pdp-upsell",
  "drawer",
  "cart-suggestions",
] as const;
export type Placement = (typeof PLACEMENTS)[number];

export const PLACEMENT_LABELS: Readonly<Record<Placement, string>> = {
  "home-trending": "Home · Trending now",
  "home-deals": "Home · Hot deals",
  "home-new": "Home · New arrivals",
  "recently-viewed": "Recently viewed",
  catalogue: "Product lists",
  "pdp-main": "Product page · Add to cart",
  "pdp-bundle": "Product page · Bought together",
  "pdp-related": "Product page · Related",
  "pdp-upsell": "Product page · Upgrade",
  drawer: "Cart drawer suggestions",
  "cart-suggestions": "Cart page suggestions",
};

export function isPlacement(value: unknown): value is Placement {
  return typeof value === "string" && (PLACEMENTS as readonly string[]).includes(value);
}

export interface PurchasedItem {
  readonly productId: string;
  readonly quantity: number;
}

/** The fields the summary needs from a stored event. */
export interface SummaryEvent {
  readonly name: EventName;
  readonly at: Date;
  readonly sessionId: string;
  readonly productId?: string;
  readonly placement?: string;
  readonly quantity?: number;
  readonly items?: readonly PurchasedItem[];
}

export interface PlacementSummary {
  readonly placement: string;
  readonly impressions: number;
  readonly clicks: number;
  readonly adds: number;
  /** Units bought in the same session after being added from this placement. */
  readonly purchasedUnits: number;
  /** Null when nothing was shown, so a missing figure is never presented as 0%. */
  readonly clickRate: number | null;
  readonly addRate: number | null;
}

interface Tally {
  impressions: number;
  clicks: number;
  adds: number;
  purchasedUnits: number;
}

const rate = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

/**
 * Per-placement performance. A purchased unit is credited to the placement it
 * was most recently added from, in the same session, before the purchase.
 */
export function summarizePlacements(events: readonly SummaryEvent[]): PlacementSummary[] {
  const tallies = new Map<string, Tally>();
  const tally = (placement: string): Tally => {
    const existing = tallies.get(placement);
    if (existing) return existing;
    const created = { impressions: 0, clicks: 0, adds: 0, purchasedUnits: 0 };
    tallies.set(placement, created);
    return created;
  };

  const adds: SummaryEvent[] = [];
  for (const event of events) {
    if (!event.placement) continue;
    if (event.name === "rec_impression") tally(event.placement).impressions += 1;
    else if (event.name === "rec_click") tally(event.placement).clicks += 1;
    else if (event.name === "add_to_cart") {
      tally(event.placement).adds += 1;
      adds.push(event);
    }
  }

  for (const purchase of events) {
    if (purchase.name !== "purchase") continue;
    for (const item of purchase.items ?? []) {
      const source = adds
        .filter((a) => a.sessionId === purchase.sessionId && a.productId === item.productId && a.at.getTime() <= purchase.at.getTime())
        .reduce<SummaryEvent | undefined>((latest, a) => (!latest || a.at.getTime() >= latest.at.getTime() ? a : latest), undefined);
      if (source?.placement) tally(source.placement).purchasedUnits += item.quantity;
    }
  }

  return [...tallies]
    .map(([placement, t]) => ({ placement, ...t, clickRate: rate(t.clicks, t.impressions), addRate: rate(t.adds, t.impressions) }))
    .sort((a, b) => b.impressions - a.impressions || b.adds - a.adds);
}
