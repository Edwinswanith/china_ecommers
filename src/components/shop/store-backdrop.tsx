"use client";

import { useEffect } from "react";

/** Drifting light, a faint grid and film grain behind the storefront. Purely decorative. */
export function StoreBackdrop() {
  return (
    <div className="store-backdrop" aria-hidden="true">
      <div className="aurora aurora-a" />
      <div className="aurora aurora-b" />
      <div className="aurora aurora-c" />
      <div className="backdrop-grid" />
      <div className="backdrop-grain" />
    </div>
  );
}

/**
 * Tells each .card-glow where the pointer is, so its spotlight can follow it.
 * One listener for the whole page; only on devices with a precise pointer.
 */
export function PointerGlow() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const update = (): void => {
      frame = 0;
      const card = last?.target instanceof Element ? last.target.closest<HTMLElement>(".card-glow") : null;
      if (!card || !last) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${last.clientX - rect.left}px`);
      card.style.setProperty("--my", `${last.clientY - rect.top}px`);
    };
    const onMove = (event: PointerEvent): void => {
      last = event;
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
