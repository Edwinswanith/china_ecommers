import { Truck } from "lucide-react";
import Link from "next/link";
import { DemoTag } from "@/components/ui/demo-tag";
import type { ActiveMoneySettings } from "@/lib/data/settings";
import { formatMoney } from "@/lib/domain/money";
import { formatRate } from "@/lib/domain/store-settings";

/** What delivery and duties add to this product's price, in one line under the price. */
export function DeliveryNote({ settings, currency }: { readonly settings: ActiveMoneySettings; readonly currency: string }) {
  const { shippingPerSellerMinor, freeShippingThresholdMinor, dutyMode, dutyRateBps } = settings.values;
  const delivery =
    shippingPerSellerMinor === 0
      ? "Free delivery"
      : `+${formatMoney(shippingPerSellerMinor, currency)} delivery from this seller${freeShippingThresholdMinor !== null ? `, free on orders over ${formatMoney(freeShippingThresholdMinor, currency)}` : ""}`;
  const duties = dutyMode === "included" ? "Duties included" : `Duties estimated at ${formatRate(dutyRateBps)} at checkout`;
  const demo = !settings.confirmed.has("shipping") || !settings.confirmed.has("duties");
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-subtle">
      <Truck size={15} className="shrink-0" aria-hidden="true" />
      <span>
        {delivery} · {duties}.{" "}
        <Link href="/policies/shipping" className="underline underline-offset-2 hover:text-fg">Details</Link>
      </span>
      {demo ? <DemoTag label="Demo rates" title="Placeholder delivery and duty figures for the demo. The real rates are set before launch." /> : null}
    </p>
  );
}
