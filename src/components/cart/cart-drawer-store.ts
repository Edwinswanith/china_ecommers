"use client";

import { useSyncExternalStore } from "react";

/** What was just added, shown at the top of the drawer. */
export interface AddedLine {
  readonly productId: string;
  readonly name: string;
  readonly image: string | null;
  readonly priceLabel: string;
  readonly quantity: number;
}

export interface DrawerState {
  readonly open: boolean;
  readonly added: readonly AddedLine[];
  /** Changes on every opening, so suggestions are fetched fresh each time. */
  readonly openedAt: number;
}

const CLOSED: DrawerState = { open: false, added: [], openedAt: 0 };
let state: DrawerState = CLOSED;
const listeners = new Set<() => void>();

function publish(next: DrawerState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Confirm an addition and suggest what goes with it. */
export function openCartDrawer(added: readonly AddedLine[]): void {
  publish({ open: true, added, openedAt: Date.now() });
}

export function closeCartDrawer(): void {
  publish({ ...state, open: false });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCartDrawer(): DrawerState {
  return useSyncExternalStore(subscribe, () => state, () => CLOSED);
}
