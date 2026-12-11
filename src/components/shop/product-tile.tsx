"use client";

import Link from "next/link";
import type { ProductTile } from "@/lib/actions/recommendations";
import { formatMoney } from "@/lib/domain/money";
import { discountPercent } from "@/lib/domain/recommendations";
import { QuickAdd } from "../cart/quick-add";
import { ProductImage } from "../product-image";

interface ProductTileCardProps {
  readonly tile: ProductTile;
  readonly openDrawer?: boolean;
}

/** A compact product card for browser-loaded lists: suggestions and recently viewed. */
export function ProductTileCard({ tile, openDrawer = true }: ProductTileCardProps) {
  const discount = discountPercent(tile.priceMinor, tile.compareAtMinor);
  return (
    <article data-product-id={tile.id} className="card-glow lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative overflow-hidden">
        <ProductImage src={tile.image} alt="" sizes="(min-width: 1024px) 20vw, 45vw" className="transition-transform duration-500 ease-out group-hover:scale-[1.05]" />
        {discount > 0 ? <span className="num absolute left-2.5 top-2.5 rounded-full bg-sale px-2 py-0.5 text-[11.5px] font-bold text-on-sale">{discount}% off</span> : null}
        <QuickAdd productId={tile.id} name={tile.name} image={tile.image} priceMinor={tile.priceMinor} currency={tile.currency} stock={tile.stock} openDrawer={openDrawer} className="absolute bottom-2.5 right-2.5 z-10" />
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <p className="text-[12px] font-medium text-subtle">{tile.categoryName}</p>
        <h3 className="mt-0.5 line-clamp-2 text-[14.5px] font-semibold leading-snug tracking-tight">
          <Link href={`/products/${tile.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">{tile.name}</Link>
        </h3>
        <p className="mt-auto flex items-baseline gap-2 pt-2.5">
          <span className="num text-[16px] font-bold">{formatMoney(tile.priceMinor, tile.currency)}</span>
          {discount > 0 && tile.compareAtMinor ? <span className="num text-[12.5px] text-subtle line-through">{formatMoney(tile.compareAtMinor, tile.currency)}</span> : null}
        </p>
      </div>
    </article>
  );
}
