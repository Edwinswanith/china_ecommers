/**
 * The shopper's analytics choice, kept on this device. Essential storage
 * (cart, theme, recently viewed) works either way; only analytics waits for a yes.
 */
export const CONSENT_KEY = "curio.consent.v1";
const CHANGE_EVENT = "curio:consent";
const OPEN_EVENT = "curio:consent-open";

export type ConsentState = "unset" | "granted" | "denied";

export function readConsent(): ConsentState {
  if (typeof window === "undefined") return "unset";
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return "unset";
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && "analytics" in parsed) {
      return (parsed as { analytics: unknown }).analytics === true ? "granted" : "denied";
    }
  } catch {
    // Unreadable or blocked storage: ask again.
  }
  return "unset";
}

export function saveConsent(analytics: boolean): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics, at: Date.now() }));
  } catch {
    // Storage blocked: the choice applies to this page only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeConsent(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Reopen the choice, e.g. from the footer's "Privacy choices" link. */
export function openConsentChoices(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function subscribeConsentOpen(listener: () => void): () => void {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
