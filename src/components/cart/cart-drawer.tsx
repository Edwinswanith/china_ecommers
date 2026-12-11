"use client";

import { track } from "@/lib/analytics/track";
import { Tracked } from "../shop/tracked";
import { ArrowRight, Check, Lock, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { loadRecommendations, type ProductTile } from "@/lib/actions/recommendations";
import { formatMoney } from "@/lib/domain/money";
import { FreeDeliveryNudge } from "./order-totals";
import { discountPercent } from "@/lib/domain/recommendations";
import { ProductImage } from "../product-image";
import { closeCartDrawer, useCartDrawer } from "./cart-drawer-store";
import { cart, useCart } from "./cart-store";
import { useCartProducts } from "./use-cart-products";

const SUGGESTIONS = 3;
/** The browser gives up on suggestions after this, so the drawer never shows placeholders forever. */
const CLIENT_TIMEOUT_MS = 3000;
const HIDE_KEY = "curio.drawer.hideSuggestions";

function suggestionsHidden(): boolean {
  try {
    return window.sessionStorage.getItem(HIDE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Slides in after something is added: confirms it, shows the running total,
 * offers the next step (checkout) and a few things that go with the cart.
 * A native modal dialog, so focus stays inside and Escape closes it.
 */
export function CartDrawer() {
  const { open, added, openedAt } = useCartDrawer();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="cart-drawer"
      aria-labelledby="cart-drawer-title"
      onClose={closeCartDrawer}
      onClick={(event) => {
        // A click on the dimmed backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) closeCartDrawer();
      }}
    >
      {open ? <DrawerBody key={openedAt} added={added} /> : null}
    </dialog>
  );
}

function DrawerBody({ added }: { added: ReturnType<typeof useCartDrawer>["added"] }) {
  const data = useCartProducts();
  const lines = useCart();
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);
  const title = added.length === 1 ? "Added to your cart" : `${added.length} items added to your cart`;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id="cart-drawer-title" className="flex items-center gap-2.5 text-[17px] font-bold tracking-tight">
          <span className="pop-in grid h-7 w-7 place-items-center rounded-full bg-ok text-on-ok"><Check size={16} strokeWidth={3} aria-hidden="true" /></span>
          {title}
        </h2>
        <button type="button" onClick={closeCartDrawer} className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-subtle transition-colors hover:bg-muted hover:text-fg" aria-label="Close">
          <X size={19} aria-hidden="true" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        <ul className="space-y-3">
          {added.map((line) => (
            <li key={line.productId} className="animate-fade flex items-center gap-3.5">
              <div className="w-16 shrink-0 overflow-hidden rounded-xl"><ProductImage src={line.image} alt="" sizes="64px" /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{line.name}</p>
                <p className="num text-[13.5px] text-subtle">{line.quantity} × {line.priceLabel}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-5 rounded-2xl bg-muted p-4">
          <div className="flex items-baseline justify-between text-[14.5px]">
            <span className="text-subtle">Cart · {units} {units === 1 ? "item" : "items"}</span>
            <span className="num text-[18px] font-bold">{data.loading && data.rows.length === 0 ? "…" : formatMoney(data.quote.totalMinor, data.currency)}</span>
          </div>
          <p className="mt-1 text-[12.5px] text-subtle">
            {data.pricing === null ? "Including delivery." : data.quote.freeShipping ? "Includes free delivery." : `Includes ${formatMoney(data.quote.shippingMinor, data.currency)} delivery.`}
            {data.pricing?.rules.dutyMode === "included" ? " Duties included." : ""}
          </p>
          <FreeDeliveryNudge data={data} className="mt-3 bg-surface" />
          <Link href="/checkout" onClick={closeCartDrawer} className="btn btn-primary btn-lg mt-4 w-full">
            <Lock size={16} aria-hidden="true" /> Checkout <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Link href="/cart" onClick={closeCartDrawer} className="btn btn-ghost">View cart</Link>
            <button type="button" onClick={closeCartDrawer} className="btn btn-ghost">Keep shopping</button>
          </div>
        </div>

        <Suggestions cartIds={lines.map((line) => line.productId)} />
      </div>
    </div>
  );
}

function Suggestions({ cartIds }: { cartIds: readonly string[] }) {
  // Fetched once per opening, from what was in the cart at that moment, so the list does not jump while shopping from it.
  const [seeds] = useState(() => [...cartIds]);
  const [tiles, setTiles] = useState<readonly ProductTile[] | null>(null);
  const [addedIds, setAddedIds] = useState<ReadonlySet<string>>(new Set());

  const [hidden, setHidden] = useState(suggestionsHidden);

  useEffect(() => {
    if (hidden) return;
    let cancelled = false;
    const timer = window.setTimeout(() => !cancelled && setTiles((current) => current ?? []), CLIENT_TIMEOUT_MS);
    loadRecommendations(seeds, SUGGESTIONS)
      .then((result) => !cancelled && setTiles(result))
      .catch(() => !cancelled && setTiles([]))
      .finally(() => window.clearTimeout(timer));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [seeds, hidden]);

  const hide = (): void => {
    try {
      window.sessionStorage.setItem(HIDE_KEY, "1");
    } catch {
      // Storage blocked: hide for this drawer only.
    }
    setHidden(true);
  };

  if (hidden || (tiles !== null && tiles.length === 0)) return null;
  const heading = tiles?.[0]?.reason === "bought-together" ? "Often bought together" : "Goes well with your cart";

  return (
    <section className="mt-6" aria-labelledby="drawer-suggestions">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 id="drawer-suggestions" className="text-[15px] font-bold tracking-tight">{heading}</h3>
        <button type="button" onClick={hide} className="min-h-11 px-1 text-[13px] font-medium text-subtle transition-colors hover:text-fg sm:min-h-0">Hide</button>
      </div>
      {tiles === null ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: SUGGESTIONS }, (_, index) => <div key={index} className="skeleton h-[72px]" />)}
        </div>
      ) : (
        <Tracked placement="drawer">
        <ul className="space-y-2.5">
          {tiles.map((tile, index) => {
            const isAdded = addedIds.has(tile.id);
            const discount = discountPercent(tile.priceMinor, tile.compareAtMinor);
            return (
              <li key={tile.id} data-product-id={tile.id} className="animate-rise flex items-center gap-3 rounded-xl border border-line p-2.5" style={{ animationDelay: `${index * 70}ms` }}>
                <Link href={`/products/${tile.slug}`} onClick={closeCartDrawer} className="w-14 shrink-0 overflow-hidden rounded-lg"><ProductImage src={tile.image} alt="" sizes="56px" /></Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/products/${tile.slug}`} onClick={closeCartDrawer} className="line-clamp-1 text-[14px] font-semibold hover:text-brand">{tile.name}</Link>
                  <p className="flex items-baseline gap-2">
                    <span className="num text-[14px] font-bold">{formatMoney(tile.priceMinor, tile.currency)}</span>
                    {discount > 0 ? <span className="num text-[12px] font-semibold text-sale">{discount}% off</span> : null}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isAdded}
                  onClick={() => {
                    cart.add(tile.id, 1);
                    track("add_to_cart", { productId: tile.id, quantity: 1, placement: "drawer" });
                    setAddedIds((current) => new Set([...current, tile.id]));
                  }}
                  className={`btn btn-sm shrink-0 ${isAdded ? "btn-success" : "btn-ghost"}`}
                  aria-label={isAdded ? `${tile.name} added` : `Add ${tile.name} to cart`}
                >
                  {isAdded ? <><Check size={15} aria-hidden="true" /> Added</> : "Add"}
                </button>
              </li>
            );
          })}
        </ul>
        </Tracked>
      )}
    </section>
  );
}
