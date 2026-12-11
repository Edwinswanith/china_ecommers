import { isPlacement, type EventName, type Placement } from "@/lib/domain/events";
import { readConsent, subscribeConsent } from "./consent";

/**
 * A tiny event queue. Nothing is recorded without analytics consent; events
 * are batched and sent in the background so tracking never slows a tap down.
 */
const ENDPOINT = "/api/events";
const SESSION_KEY = "curio.sid";
const FLUSH_MS = 4000;
const MAX_BATCH = 50;

export interface TrackInput {
  readonly productId?: string;
  readonly placement?: Placement;
  readonly quantity?: number;
  readonly query?: string;
  readonly resultCount?: number;
}

interface QueuedEvent extends TrackInput {
  readonly id: string;
  readonly name: Exclude<EventName, "purchase">;
  readonly at: number;
  readonly sessionId: string;
}

let queue: QueuedEvent[] = [];
/** Page-level events that a re-render must not count twice. */
const ONCE_PER_PAGE: ReadonlySet<string> = new Set(["product_view", "search", "begin_checkout"]);
const REPEAT_WINDOW_MS = 1500;
const lastSeen = new Map<string, number>();
let timer: number | undefined;
let listening = false;

function sessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

/** The anonymous session id, only when the shopper has allowed analytics. */
export function analyticsSessionId(): string | null {
  return readConsent() === "granted" ? sessionId() : null;
}

function device(): "mobile" | "desktop" {
  return window.matchMedia("(max-width: 767px), (pointer: coarse)").matches ? "mobile" : "desktop";
}

function flush(useBeacon = false): void {
  window.clearTimeout(timer);
  timer = undefined;
  if (queue.length === 0) return;
  const batch = queue.slice(0, MAX_BATCH);
  queue = queue.slice(MAX_BATCH);
  const body = JSON.stringify({ events: batch, device: device() });
  if (useBeacon && navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "application/json" }))) return;
  void fetch(ENDPOINT, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {
    // Analytics is best effort; a lost batch is not worth bothering the shopper about.
  });
  if (queue.length > 0) flush(useBeacon);
}

function listen(): void {
  if (listening) return;
  listening = true;
  window.addEventListener("pagehide", () => flush(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(true);
  });
  // Withdrawing consent drops anything not yet sent.
  subscribeConsent(() => {
    if (readConsent() !== "granted") queue = [];
  });
}

export function track(name: Exclude<EventName, "purchase">, input: TrackInput = {}): void {
  if (typeof window === "undefined" || readConsent() !== "granted") return;
  if (ONCE_PER_PAGE.has(name)) {
    const key = `${name}|${input.productId ?? ""}|${input.query ?? ""}|${window.location.pathname}`;
    const previous = lastSeen.get(key);
    const now = Date.now();
    lastSeen.set(key, now);
    if (previous !== undefined && now - previous < REPEAT_WINDOW_MS) return;
  }
  listen();
  queue.push({ ...input, id: crypto.randomUUID(), name, at: Date.now(), sessionId: sessionId() });
  if (queue.length >= MAX_BATCH) flush();
  else if (timer === undefined) timer = window.setTimeout(() => flush(), FLUSH_MS);
}

/** The placement a product was shown in, read from the nearest `data-placement` container. */
export function placementOf(element: Element | null, fallback?: Placement): Placement | undefined {
  const value = element?.closest<HTMLElement>("[data-placement]")?.dataset.placement;
  return isPlacement(value) ? value : fallback;
}
