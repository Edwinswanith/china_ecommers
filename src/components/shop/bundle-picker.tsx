"use client";

import { track } from "@/lib/analytics/track";
import { Check, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatMoney } from "@/lib/domain/money";
import { openCartDrawer } from "../cart/cart-drawer-store";
import { cart } from "../cart/cart-store";
import { ProductImage } from "../product-image";

export interface BundleItem {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly image: string | null;
  readonly priceMinor: number;
  readonly currency: string;
}

/**
 * "Frequently bought together": this product plus what other buyers added to
 * the same order. Each extra can be unticked; one button adds the selection.
 */
export function BundlePicker({ items }: { items: readonly BundleItem[] }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(items.map((item) => item.id)));
  const [current, ...extras] = items;
  const chosen = items.filter((item) => selected.has(item.id));
  const total = chosen.reduce((sum, item) => sum + item.priceMinor, 0);
  const currency = current.currency;

  const toggle = (id: string): void =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const addAll = (): void => {
    chosen.forEach((item) => {
      cart.add(item.id, 1);
      track("add_to_cart", { productId: item.id, quantity: 1, placement: "pdp-bundle" });
    });
    openCartDrawer(chosen.map((item) => ({ productId: item.id, name: item.name, image: item.image, priceLabel: formatMoney(item.priceMinor, item.currency), quantity: 1 })));
  };

  return (
    <div className="panel p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        {items.map((item, index) => (
          <div key={item.id} className="flex items-center gap-3">
            {index > 0 ? <Plus size={18} className="text-subtle" aria-hidden="true" /> : null}
            <div className={`w-20 overflow-hidden rounded-xl border border-line transition-opacity duration-200 sm:w-24 ${selected.has(item.id) ? "" : "opacity-35"}`}>
              <ProductImage src={item.image} alt="" sizes="96px" />
            </div>
          </div>
        ))}
      </div>

      <ul className="mt-5 space-y-2.5">
        <li className="flex items-center gap-3 text-[14.5px]">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-brand text-on-brand"><Check size={13} strokeWidth={3} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1"><strong className="font-semibold">This item:</strong> {current.name}</span>
          <span className="num font-semibold">{formatMoney(current.priceMinor, current.currency)}</span>
        </li>
        {extras.map((item) => (
          <li key={item.id} data-product-id={item.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[14.5px]">
              <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} className="h-5 w-5 shrink-0 cursor-pointer accent-[var(--brand)]" />
              <span className="min-w-0 flex-1">
                <Link href={`/products/${item.slug}`} className="hover:text-brand hover:underline">{item.name}</Link>
              </span>
              <span className="num font-semibold">{formatMoney(item.priceMinor, item.currency)}</span>
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
        <p className="text-[14.5px] text-subtle">
          Total for {chosen.length} {chosen.length === 1 ? "item" : "items"}: <span className="num text-[18px] font-bold text-fg">{formatMoney(total, currency)}</span>
        </p>
        <button type="button" onClick={addAll} disabled={chosen.length === 0} className="btn btn-primary">
          <ShoppingBag size={17} aria-hidden="true" /> {chosen.length > 1 ? `Add all ${chosen.length} to cart` : "Add to cart"}
        </button>
      </div>
    </div>
  );
}
