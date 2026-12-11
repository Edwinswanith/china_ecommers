"use client";

import { ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { cart } from "./cart-store";

/** Puts a cancelled order's items back in the cart, so the shopper can try again. */
export function RestoreCartButton({ lines }: { readonly lines: ReadonlyArray<{ readonly productId: string; readonly quantity: number }> }) {
  const router = useRouter();
  const restore = (): void => {
    for (const line of lines) cart.add(line.productId, line.quantity);
    router.push("/cart");
  };
  return (
    <button type="button" onClick={restore} className="btn btn-primary">
      <ShoppingBag size={17} aria-hidden="true" /> Put the items back in my cart
    </button>
  );
}
