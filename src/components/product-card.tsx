import { Flame, Truck } from "lucide-react";
import Link from "next/link";
import { countryName } from "@/lib/config/markets";
import type { ProductListing } from "@/lib/data/catalog";
import { formatMoney } from "@/lib/domain/money";
import { discountPercent } from "@/lib/domain/recommendations";
import { QuickAdd } from "./cart/quick-add";
import { ProductImage } from "./product-image";
import { RatingSummary } from "./rating";

/** At or below this, say how many are left. A real stock figure, never invented. */
const LOW_STOCK = 5;

interface ProductCardProps {
  product: ProductListing;
  priority?: boolean;
  /** A merchandising label backed by real data, e.g. "Bestseller" or "#1 this month". */
  badge?: string;
  /** A short line of real evidence, e.g. "12 bought in the last 30 days". */
  note?: string | null;
}

/**
 * The whole card opens the product (the name's link is stretched over it);
 * the round button adds to the cart without leaving the page.
 */
export function ProductCard({ product, priority = false, badge, note }: ProductCardProps) {
  const soldOut = product.stock <= 0;
  const discount = discountPercent(product.priceMinor, product.compareAtMinor);
  return (
    <article data-product-id={product.id} className="card-glow lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface focus-within:ring-2 focus-within:ring-brand">
      <div className="relative overflow-hidden">
        <ProductImage src={product.images[0]} alt={product.name} priority={priority} className="transition-transform duration-500 ease-out group-hover:scale-[1.05]" />
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1.5 sm:left-3 sm:top-3">
          {soldOut ? <span className="rounded-full bg-surface/95 px-2.5 py-1 text-[12px] font-semibold text-fg shadow-sm">Out of stock</span> : null}
          {!soldOut && badge ? (
            <span className="badge-shine flex items-center gap-1 rounded-full bg-inverse px-2 py-0.5 text-[11px] sm:px-2.5 sm:py-1 sm:text-[12px] font-bold text-on-inverse shadow-sm">
              <Flame size={13} className="text-accent" aria-hidden="true" /> {badge}
            </span>
          ) : null}
          {!soldOut && discount > 0 ? <span className="num rounded-full bg-sale px-2 py-0.5 text-[11px] sm:px-2.5 sm:py-1 sm:text-[12px] font-bold text-on-sale">{discount}% off</span> : null}
        </div>
        <QuickAdd
          productId={product.id}
          name={product.name}
          image={product.images[0] ?? null}
          priceMinor={product.priceMinor}
          currency={product.currency}
          stock={product.stock}
          className="absolute bottom-2 right-2 z-10 sm:bottom-3 sm:right-3 translate-y-1 opacity-90 group-hover:translate-y-0 group-hover:opacity-100"
        />
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-[12px] font-medium text-subtle sm:text-[12.5px]">{product.category.name}</p>
        <h3 className="mt-1 line-clamp-2 text-[14.5px] font-semibold leading-snug sm:text-[16px] tracking-tight transition-colors group-hover:text-brand">
          <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">{product.name}</Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[14px] max-sm:hidden leading-snug text-subtle">{product.tagline}</p>
        <div className="mt-auto pt-3 sm:pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="num text-[17px] font-bold sm:text-[19px] tracking-tight">{formatMoney(product.priceMinor, product.currency)}</span>
              {discount > 0 && product.compareAtMinor ? <span className="num text-[12.5px] text-subtle line-through sm:text-[13.5px]">{formatMoney(product.compareAtMinor, product.currency)}</span> : null}
            </p>
            <RatingSummary ratingSum={product.ratingSum} ratingCount={product.ratingCount} compact />
          </div>
          {note ? <p className="mt-1.5 text-[12.5px] font-semibold text-accent-text">{note}</p> : null}
          {!soldOut && product.stock <= LOW_STOCK ? <p className="mt-1.5 text-[12.5px] font-semibold text-sale">Only {product.stock} left</p> : null}
          <p className="mt-3 flex min-w-0 items-center gap-1.5 border-t border-line pt-2.5 text-[12px] text-subtle sm:pt-3 sm:text-[12.5px]">
            <Truck size={14} className="shrink-0" aria-hidden="true" /> <span className="truncate">Ships from {countryName(product.vendor.countryCode)}</span>
          </p>
        </div>
      </div>
    </article>
  );
}
