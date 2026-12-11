import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { UpgradeOfferView } from "@/lib/data/upgrades";
import { formatMoney } from "@/lib/domain/money";
import { ProductImage } from "../product-image";
import { Tracked } from "./tracked";

/** "Upgrade: Fortune Lamp Pro · +₹1,500 · larger glow, remote". Opens that product; never swaps the shopper's choice. */
export function UpgradeCard({ offer }: { offer: UpgradeOfferView }) {
  const { product } = offer;
  return (
    <Tracked placement="pdp-upsell" className="mt-4">
      <Link
        href={`/products/${product.slug}`}
        data-product-id={product.id}
        className="lift group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-brand"
      >
        <span className="w-14 shrink-0 overflow-hidden rounded-xl"><ProductImage src={product.images[0]} alt="" sizes="56px" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-semibold uppercase tracking-wide text-brand">Upgrade</span>
          <span className="block truncate text-[15px] font-semibold">{product.name}</span>
          <span className="block text-[13.5px] text-subtle">
            <span className="num font-semibold text-fg">+{formatMoney(offer.differenceMinor, product.currency)}</span> · {offer.benefit}
          </span>
        </span>
        <ArrowUpRight size={18} className="shrink-0 text-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
      </Link>
    </Tracked>
  );
}
