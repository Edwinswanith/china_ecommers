"use client";

import { Tracked } from "./tracked";
import { useEffect, useState } from "react";
import { loadRecommendations, type ProductTile } from "@/lib/actions/recommendations";
import { useCart } from "../cart/cart-store";
import { ProductTileCard } from "./product-tile";

const COUNT = 4;

/** Below the cart: what goes with it. With an empty cart, the best sellers. */
export function CartSuggestions() {
  const lines = useCart();
  // Re-fetch when the set of products changes, not on quantity changes.
  const key = [...new Set(lines.map((line) => line.productId))].sort().join(",");
  const [result, setResult] = useState<{ key: string; tiles: readonly ProductTile[] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadRecommendations(key ? key.split(",") : [], COUNT)
      .then((tiles) => !cancelled && setResult({ key, tiles }))
      .catch(() => !cancelled && setResult({ key, tiles: [] }));
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Keep showing the previous list while the next one loads, so the section does not flicker.
  const tiles = result?.tiles ?? [];
  if (tiles.length === 0) return null;
  const heading = !key ? "Popular right now" : tiles[0]?.reason === "bought-together" ? "Customers also added" : "Complete your setup";
  return (
    <section className="mt-12" aria-labelledby="cart-suggestions-heading">
      <h2 id="cart-suggestions-heading" className="display mb-5 text-xl md:text-2xl">{heading}</h2>
      <Tracked placement="cart-suggestions" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tiles.map((tile) => <ProductTileCard key={tile.id} tile={tile} openDrawer={false} />)}
      </Tracked>
    </section>
  );
}
