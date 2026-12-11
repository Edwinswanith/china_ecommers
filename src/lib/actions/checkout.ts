"use server";

import { revalidatePath } from "next/cache";
import { rememberGuestOrder } from "@/lib/auth/guest-orders";
import { getSession } from "@/lib/auth/session";
import { DEFAULT_MARKET } from "@/lib/config/markets";
import { getProductsByIds, type ProductListing } from "@/lib/data/catalog";
import { recordPurchaseEvent } from "@/lib/data/events";
import { getDb } from "@/lib/db/client";
import { insertOrder, OutOfStockError } from "@/lib/db/order-writer";
import { getMoneySettings } from "@/lib/data/settings";
import { buildOrderDraft, type PricedProduct } from "@/lib/domain/cart";
import { withCommission } from "@/lib/domain/commission";
import { formatMoney } from "@/lib/domain/money";
import { pricingRulesOf, type PricingRules } from "@/lib/domain/store-settings";
import { charge } from "@/lib/payments";
import { clientAddress, isRateLimited } from "@/lib/rate-limit";
import { addressSchema, cartLinesSchema, guestContactSchema } from "@/lib/validation/schemas";

export interface CartProduct {
  readonly id: string;
  /** Needed to work out delivery, which is charged per seller. */
  readonly vendorId: string;
  readonly slug: string;
  readonly name: string;
  readonly image: string | null;
  readonly priceMinor: number;
  readonly currency: string;
  readonly stock: number;
  readonly vendorName: string;
  readonly vendorCountry: string;
}

const toCartProduct = (p: ProductListing): CartProduct => ({
  id: p.id,
  vendorId: p.vendorId,
  slug: p.slug,
  name: p.name,
  image: p.images[0] ?? null,
  priceMinor: p.priceMinor,
  currency: p.currency,
  stock: p.stock,
  vendorName: p.vendor.name,
  vendorCountry: p.vendor.countryCode,
});

const toPriced = (p: ProductListing): PricedProduct => ({
  id: p.id,
  vendorId: p.vendorId,
  name: p.name,
  image: p.images[0] ?? null,
  priceMinor: p.priceMinor,
  currency: p.currency,
  stock: p.stock,
  purchasable: true,
});

export interface CartPricing {
  readonly rules: PricingRules;
  /** True while delivery or duty figures are placeholders, so the cart can say so. */
  readonly demoShipping: boolean;
  readonly demoDuties: boolean;
}

export interface CartSnapshot {
  readonly products: CartProduct[];
  readonly pricing: CartPricing;
}

/** Current price and stock for the products in a browser cart, plus the delivery and duty rules. */
export async function loadCart(productIds: readonly string[]): Promise<CartSnapshot> {
  const ids = productIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 50);
  const [products, settings] = await Promise.all([ids.length > 0 ? getProductsByIds(ids) : Promise.resolve([]), getMoneySettings()]);
  return {
    products: products.map(toCartProduct),
    pricing: { rules: pricingRulesOf(settings.values), demoShipping: !settings.confirmed.has("shipping"), demoDuties: !settings.confirmed.has("duties") },
  };
}

export type PlaceOrderResult =
  | { readonly ok: true; readonly orderId: string }
  | { readonly ok: false; readonly errors: readonly string[]; readonly fieldErrors?: Readonly<Record<string, string>> };

/** Generous for real shoppers, tight enough to stop scripted order spam. */
const ORDERS_PER_WINDOW = 10;
const ORDER_WINDOW_MS = 10 * 60 * 1000;
const TOO_MANY_ORDERS = "Too many orders from this connection in a few minutes. Please wait a little and try again.";

/**
 * Place an order from a customer account, or as a guest. A guest gives an
 * email for order updates, and this device remembers the order for them.
 */
export async function placeOrderAction(rawLines: unknown, rawAddress: unknown, rawAnalyticsSession?: unknown, rawExpectedTotal?: unknown): Promise<PlaceOrderResult> {
  const session = await getSession();
  if (session && session.role !== "customer") return { ok: false, errors: ["Vendor and admin accounts cannot place orders. Sign in with a customer account."] };

  let guestEmail: string | null = null;
  if (!session) {
    const contact = guestContactSchema.safeParse(rawAddress);
    if (!contact.success) return { ok: false, errors: ["Please check your email address."], fieldErrors: { email: contact.error.issues[0]?.message ?? "Enter a valid email address." } };
    guestEmail = contact.data.email;
  }
  const limited = await Promise.all([
    isRateLimited(`checkout:ip:${await clientAddress()}`, ORDERS_PER_WINDOW, ORDER_WINDOW_MS),
    isRateLimited(`checkout:buyer:${session?.userId ?? guestEmail}`, ORDERS_PER_WINDOW, ORDER_WINDOW_MS),
  ]);
  if (limited.some(Boolean)) return { ok: false, errors: [TOO_MANY_ORDERS] };

  const lines = cartLinesSchema.safeParse(rawLines);
  if (!lines.success) return { ok: false, errors: ["Your cart could not be read. Please refresh and try again."] };
  const address = addressSchema.safeParse(rawAddress);
  if (!address.success) {
    const fieldErrors = Object.fromEntries(address.error.issues.map((i) => [String(i.path[0]), i.message]));
    return { ok: false, errors: ["Please check your delivery address."], fieldErrors };
  }

  const [products, settings] = await Promise.all([getProductsByIds(lines.data.map((l) => l.productId)), getMoneySettings()]);
  const result = buildOrderDraft(lines.data, products.map(toPriced), pricingRulesOf(settings.values));
  if (!result.ok) return { ok: false, errors: result.errors };
  // Never charge a different amount from the one on screen: if a price or a delivery rule changed meanwhile, stop and show the new total.
  const expected = typeof rawExpectedTotal === "number" && Number.isSafeInteger(rawExpectedTotal) ? rawExpectedTotal : null;
  if (expected !== null && expected !== result.draft.totalMinor) {
    return { ok: false, errors: [`Your total has changed to ${formatMoney(result.draft.totalMinor, result.draft.currency)} because a price or delivery charge was updated. Please check your order and place it again.`] };
  }

  try {
    const payment = await charge({ amountMinor: result.draft.totalMinor, currency: result.draft.currency, customerId: session?.userId ?? null });
    if (payment.status === "failed") return { ok: false, errors: ["Payment was declined. Please try another method."] };
    const order = await insertOrder(await getDb(), {
      customerId: session?.userId ?? null,
      guestEmail,
      marketCountry: DEFAULT_MARKET.code,
      // Commission is fixed now, from the rates in force, and stored on each line.
      draft: withCommission(result.draft, new Map(products.map((p) => [p.id, p.categoryId])), settings.values),
      shippingAddress: { ...address.data, country: DEFAULT_MARKET.code },
      payment,
      settingsVersionId: settings.versionId,
    });
    if (!session) await rememberGuestOrder(order.id);
    // Only sent by browsers that allowed analytics; links the purchase to that anonymous session.
    const analyticsSession = typeof rawAnalyticsSession === "string" && /^[0-9a-f-]{36}$/i.test(rawAnalyticsSession) ? rawAnalyticsSession : null;
    if (analyticsSession) {
      await recordPurchaseEvent({
        sessionId: analyticsSession,
        orderId: order.id,
        currency: result.draft.currency,
        items: result.draft.shipments.flatMap((shipment) =>
          shipment.items.map((item) => ({ productId: item.productId, sellerId: shipment.vendorId, quantity: item.quantity, unitPriceMinor: item.unitPriceMinor })),
        ),
      });
    }
    revalidatePath("/", "layout");
    return { ok: true, orderId: order.id };
  } catch (error: unknown) {
    if (error instanceof OutOfStockError) return { ok: false, errors: [error.message] };
    console.error("placeOrderAction failed", error);
    return { ok: false, errors: ["We could not place your order. Nothing was charged. Please try again."] };
  }
}
