"use client";

import { track } from "@/lib/analytics/track";
import { Tracked } from "./tracked";
import { History } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { loadProductTiles, type ProductTile } from "@/lib/actions/recommendations";
import { ProductTileCard } from "./product-tile";

/** Product ids the shopper has looked at, newest first, kept only in their browser. */
const STORAGE_KEY = "curio.viewed.v1";
const MAX_REMEMBERED = 12;
const EMPTY: readonly string[] = [];
const listeners = new Set<() => void>();
let snapshot: readonly string[] | null = null;

function read(): readonly string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string").slice(0, MAX_REMEMBERED) : EMPTY;
  } catch {
    return EMPTY;
  }
}

const getSnapshot = (): readonly string[] => (snapshot ??= read());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function remember(productId: string): void {
  snapshot = [productId, ...getSnapshot().filter((id) => id !== productId)].slice(0, MAX_REMEMBERED);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Not remembered if storage is blocked; nothing else depends on it.
  }
  listeners.forEach((listener) => listener());
}

/** Records a product page visit. Renders nothing. */
export function TrackView({ productId }: { productId: string }) {
  useEffect(() => {
    remember(productId);
    track("product_view", { productId });
  }, [productId]);
  return null;
}

interface RecentlyViewedProps {
  /** Leave this product out, e.g. the one on the current page. */
  readonly exclude?: string;
  readonly limit?: number;
}

/** "Pick up where you left off": the products this shopper looked at recently. Hidden until there is one. */
export function RecentlyViewed({ exclude, limit = 4 }: RecentlyViewedProps) {
  const viewed = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  const ids = viewed.filter((id) => id !== exclude).slice(0, limit);
  const key = ids.join(",");
  const [tiles, setTiles] = useState<{ key: string; items: readonly ProductTile[] } | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    loadProductTiles(key.split(","))
      .then((items) => !cancelled && setTiles({ key, items }))
      .catch(() => !cancelled && setTiles({ key, items: [] }));
    return () => {
      cancelled = true;
    };
  }, [key]);

  const items = tiles?.key === key ? tiles.items : [];
  if (!key || items.length === 0) return null;
  return (
    <section className="animate-fade" aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="display mb-6 flex items-center gap-2.5 text-2xl md:text-[1.9rem]">
        <History size={24} className="text-brand" aria-hidden="true" /> Pick up where you left off
      </h2>
      <Tracked placement="recently-viewed" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map((tile) => <ProductTileCard key={tile.id} tile={tile} />)}
      </Tracked>
    </section>
  );
}
