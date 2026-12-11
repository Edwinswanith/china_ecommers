import { estimateDuties, quoteShipping, type PricingRules } from "./store-settings";

/**
 * The one calculation of what a shopper pays. The cart, the drawer, checkout
 * and the server that places the order all call this, so the amount charged
 * always equals the amount shown.
 */

export interface QuoteLine {
  readonly vendorId: string;
  readonly lineTotalMinor: number;
}

export interface SellerQuote {
  readonly vendorId: string;
  readonly itemsMinor: number;
  readonly shippingMinor: number;
}

export interface OrderQuote {
  readonly itemsMinor: number;
  /** One entry per seller, in the order they first appear in the cart. */
  readonly sellers: readonly SellerQuote[];
  readonly shippingMinor: number;
  readonly dutiesMinor: number;
  readonly totalMinor: number;
  readonly freeShipping: boolean;
  /** How much more to add for free delivery, or null. */
  readonly amountToFreeMinor: number | null;
}

export function quoteOrder(lines: readonly QuoteLine[], rules: PricingRules): OrderQuote {
  const bySeller = new Map<string, number>();
  for (const line of lines) bySeller.set(line.vendorId, (bySeller.get(line.vendorId) ?? 0) + line.lineTotalMinor);
  const itemsMinor = [...bySeller.values()].reduce((sum, value) => sum + value, 0);
  const shipping = quoteShipping(bySeller.size, itemsMinor, rules);
  const dutiesMinor = estimateDuties(itemsMinor, rules);
  return {
    itemsMinor,
    sellers: [...bySeller].map(([vendorId, sellerItems]) => ({ vendorId, itemsMinor: sellerItems, shippingMinor: shipping.perSellerMinor })),
    shippingMinor: shipping.totalMinor,
    dutiesMinor,
    totalMinor: itemsMinor + shipping.totalMinor + dutiesMinor,
    freeShipping: shipping.free,
    amountToFreeMinor: shipping.amountToFreeMinor,
  };
}
