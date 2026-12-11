"use client";

import { useEffect, useMemo, useState } from "react";
import { loadCart, type CartPricing, type CartProduct, type CartSnapshot } from "@/lib/actions/checkout";
import type { CartLine } from "@/lib/domain/cart";
import { quoteOrder, type OrderQuote } from "@/lib/domain/order-quote";
import { useCart } from "./cart-store";

export interface CartRow {
  readonly line: CartLine;
  readonly product: CartProduct;
}

export interface CartData {
  readonly loading: boolean;
  readonly rows: readonly CartRow[];
  /** Lines whose product is no longer sold. */
  readonly unavailable: readonly CartLine[];
  /** Items only, before delivery and duties. */
  readonly subtotalMinor: number;
  /** Items, delivery and duties: worked out exactly as checkout will charge it. */
  readonly quote: OrderQuote;
  /** Null until the server has answered. */
  readonly pricing: CartPricing | null;
  readonly currency: string;
  readonly lineCount: number;
}

const EMPTY: CartSnapshot = { products: [], pricing: { rules: { shippingPerSellerMinor: 0, freeShippingThresholdMinor: null, dutyMode: "included", dutyRateBps: 0 }, demoShipping: false, demoDuties: false } };

/** Joins the browser cart with live price, stock and delivery rules from the server. */
export function useCartProducts(): CartData {
  const lines = useCart();
  const idsKey = useMemo(() => lines.map((l) => l.productId).sort().join(","), [lines]);
  const [loaded, setLoaded] = useState<{ key: string; snapshot: CartSnapshot } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const ids = idsKey ? idsKey.split(",") : [];
    // The rules only matter once there is something to price.
    (ids.length > 0 ? loadCart(ids) : Promise.resolve(EMPTY))
      .then((snapshot) => {
        if (!cancelled) setLoaded({ key: idsKey, snapshot });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: idsKey, snapshot: EMPTY });
      });
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  return useMemo(() => {
    const loading = loaded === null || loaded.key !== idsKey;
    const snapshot = loaded?.snapshot ?? EMPTY;
    const byId = new Map(snapshot.products.map((p) => [p.id, p]));
    const rows = lines.flatMap((line) => {
      const product = byId.get(line.productId);
      return product ? [{ line, product }] : [];
    });
    const quote = quoteOrder(
      rows.map((r) => ({ vendorId: r.product.vendorId, lineTotalMinor: r.product.priceMinor * r.line.quantity })),
      snapshot.pricing.rules,
    );
    return {
      loading,
      rows,
      unavailable: loading ? [] : lines.filter((l) => !byId.has(l.productId)),
      subtotalMinor: quote.itemsMinor,
      quote,
      pricing: loaded ? snapshot.pricing : null,
      currency: rows[0]?.product.currency ?? "INR",
      lineCount: lines.length,
    };
  }, [lines, loaded, idsKey]);
}
