"use client";

import { placementOf, track } from "@/lib/analytics/track";
import { Check, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/domain/money";
import { openCartDrawer } from "./cart-drawer-store";
import { cart } from "./cart-store";

interface QuickAddProps {
  readonly productId: string;
  readonly name: string;
  readonly image: string | null;
  readonly priceMinor: number;
  readonly currency: string;
  readonly stock: number;
  /** Open the "added to cart" drawer afterwards. Off where the cart is already on screen. */
  readonly openDrawer?: boolean;
  /** "icon" is a round button over a photo; "button" is a labelled button. */
  readonly variant?: "icon" | "button";
  readonly className?: string;
}

const CONFIRM_MS = 1600;

/** Add one to the cart without leaving the page. */
export function QuickAdd({ productId, name, image, priceMinor, currency, stock, openDrawer = true, variant = "icon", className = "" }: QuickAddProps) {
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [added]);

  if (stock <= 0) return null;

  const add = (event: React.MouseEvent<HTMLButtonElement>): void => {
    cart.add(productId, 1);
    track("add_to_cart", { productId, quantity: 1, placement: placementOf(event.currentTarget, "catalogue") });
    setAdded(true);
    if (openDrawer) openCartDrawer([{ productId, name, image, priceLabel: formatMoney(priceMinor, currency), quantity: 1 }]);
  };

  if (variant === "button") {
    return (
      <button type="button" onClick={add} className={`btn btn-sm ${added ? "btn-success" : "btn-ghost"} ${className}`} aria-label={`Add ${name} to cart`}>
        {added ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
        {added ? "Added" : "Add"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={add}
      aria-label={`Add ${name} to cart`}
      title="Add to cart"
      className={`quick-add grid h-10 w-10 cursor-pointer place-items-center rounded-full shadow-[var(--shadow-lift)] transition-[transform,background-color,color] duration-200 hover:scale-110 active:scale-95 ${added ? "bg-ok text-on-ok" : "bg-surface text-fg hover:bg-brand hover:text-on-brand"} ${className}`}
    >
      <span key={added ? "done" : "add"} className="animate-pop grid place-items-center">
        {added ? <Check size={18} strokeWidth={2.6} aria-hidden="true" /> : <Plus size={19} strokeWidth={2.4} aria-hidden="true" />}
      </span>
    </button>
  );
}
