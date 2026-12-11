"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { track } from "@/lib/analytics/track";
import type { Placement } from "@/lib/domain/events";

interface TrackedProps {
  readonly placement: Placement;
  readonly children: ReactNode;
  readonly className?: string;
  /** Render as a list item container etc. Defaults to a div. */
  readonly as?: "div" | "section";
}

const VISIBLE_SHARE = 0.5;

/**
 * Marks a group of products as one placement. Records an impression for each
 * product (`[data-product-id]`) the first time the group is half on screen,
 * and a click when a product link inside it is opened. Add-to-cart buttons
 * inside read the placement from `data-placement` themselves.
 */
export function Tracked({ placement, children, className, as = "div" }: TrackedProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = (entry.target as HTMLElement).dataset.productId;
          if (!id || seen.has(id)) continue;
          seen.add(id);
          track("rec_impression", { productId: id, placement });
          observer.unobserve(entry.target);
        }
      },
      { threshold: VISIBLE_SHARE },
    );
    const watch = (): void => element.querySelectorAll<HTMLElement>("[data-product-id]").forEach((card) => observer.observe(card));
    watch();
    // Suggestions often arrive after the first render.
    const mutations = new MutationObserver(watch);
    mutations.observe(element, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [placement]);

  const onClickCapture = (event: React.MouseEvent<HTMLElement>): void => {
    const target = event.target as Element;
    if (!target.closest('a[href^="/products/"]')) return;
    const productId = target.closest<HTMLElement>("[data-product-id]")?.dataset.productId;
    if (productId) track("rec_click", { productId, placement });
  };

  const Tag = as;
  return (
    <Tag ref={ref as React.RefObject<HTMLDivElement>} data-placement={placement} className={className} onClickCapture={onClickCapture}>
      {children}
    </Tag>
  );
}
