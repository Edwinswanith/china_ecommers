"use client";

import { Truck } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { DemoTag } from "@/components/ui/demo-tag";
import { formatMoney } from "@/lib/domain/money";
import type { CartData } from "./use-cart-products";

const DEMO_TITLE = "A placeholder delivery charge for the demo. The real rate is set before launch.";

interface OrderTotalsProps {
  readonly data: CartData;
  readonly itemsLabel: string;
  /** Count the figures up when they change (cart page). */
  readonly animated?: boolean;
  readonly className?: string;
}

function Money({ value, currency, animated }: { value: number; currency: string; animated: boolean }) {
  return animated ? <AnimatedNumber value={value} format="money" currency={currency} /> : <>{formatMoney(value, currency)}</>;
}

/** Items, delivery, duties and the total, exactly as checkout will charge them. */
export function OrderTotals({ data, itemsLabel, animated = false, className = "" }: OrderTotalsProps) {
  const { quote, pricing, currency } = data;
  const sellers = quote.sellers.length;
  const ready = pricing !== null;
  return (
    <dl className={`space-y-3 text-[15px] ${className}`}>
      <div className="flex justify-between gap-4">
        <dt className="text-subtle">{itemsLabel}</dt>
        <dd className="num font-medium"><Money value={quote.itemsMinor} currency={currency} animated={animated} /></dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-subtle">
          Delivery
          {sellers > 1 && !quote.freeShipping ? <span className="block text-[12.5px]">{sellers} sellers × {formatMoney(quote.sellers[0].shippingMinor, currency)}</span> : null}
          {pricing?.demoShipping ? <DemoTag className="mt-1 block w-fit" label="Demo rate" title={DEMO_TITLE} /> : null}
        </dt>
        <dd className="num text-right font-medium">{!ready ? "…" : quote.freeShipping ? <span className="text-ok">Free</span> : <Money value={quote.shippingMinor} currency={currency} animated={animated} />}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-subtle">
          {pricing?.rules.dutyMode === "estimated" ? "Estimated duties" : "Duties"}
          {pricing?.demoDuties ? <DemoTag className="mt-1 block w-fit" label="Demo rate" title={DEMO_TITLE} /> : null}
        </dt>
        <dd className="text-right font-medium">{!ready ? "…" : pricing.rules.dutyMode === "estimated" ? <span className="num"><Money value={quote.dutiesMinor} currency={currency} animated={animated} /></span> : <span className="text-subtle">Included in prices</span>}</dd>
      </div>
      <div className="flex justify-between gap-4 border-t border-line pt-4 text-[17px] font-bold">
        <dt>Total</dt>
        <dd className="num"><Money value={quote.totalMinor} currency={currency} animated={animated} /></dd>
      </div>
    </dl>
  );
}

/** "Add ₹X more for free delivery", with a progress bar. Nothing when delivery can't become free. */
export function FreeDeliveryNudge({ data, className = "" }: { readonly data: CartData; readonly className?: string }) {
  const threshold = data.pricing?.rules.freeShippingThresholdMinor ?? null;
  if (threshold === null || data.rows.length === 0 || data.pricing?.rules.shippingPerSellerMinor === 0) return null;
  const { quote, currency } = data;
  const progress = Math.min(100, Math.round((quote.itemsMinor / threshold) * 100));
  return (
    <div className={`rounded-xl bg-muted p-3 ${className}`}>
      <p className="flex items-center gap-2 text-[13.5px] font-medium" aria-live="polite">
        <Truck size={16} className={quote.freeShipping ? "text-ok" : "text-subtle"} aria-hidden="true" />
        {quote.freeShipping ? <span>Delivery is free on this order.</span> : <span>Add <span className="num font-semibold">{formatMoney(quote.amountToFreeMinor ?? 0, currency)}</span> more for free delivery.</span>}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Progress to free delivery">
        <div className={`h-full rounded-full transition-[width] duration-500 ${quote.freeShipping ? "bg-ok" : "bg-brand"}`} style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
