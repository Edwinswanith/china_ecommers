"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { openConsentChoices, readConsent, saveConsent, subscribeConsent, subscribeConsentOpen, type ConsentState } from "@/lib/analytics/consent";

const serverState = (): ConsentState => "granted"; // Never render the banner on the server, so it can't flash.

/**
 * Asks once whether the store may measure how shoppers use it. Both choices
 * look the same and the store works fully either way.
 */
export function ConsentBanner() {
  const consent = useSyncExternalStore(subscribeConsent, readConsent, serverState);
  const [reopened, setReopened] = useState(false);
  useEffect(() => subscribeConsentOpen(() => setReopened(true)), []);

  if (consent !== "unset" && !reopened) return null;
  const choose = (analytics: boolean): void => {
    saveConsent(analytics);
    setReopened(false);
  };

  return (
    <section
      role="region"
      aria-label="Privacy choices"
      className="animate-rise fixed inset-x-3 bottom-3 z-[45] mx-auto max-w-xl rounded-2xl border border-line bg-surface p-4 shadow-[var(--lift-shadow)] pb-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-5 sm:bottom-5 sm:p-5"
    >
      <h2 className="text-[15.5px] font-semibold tracking-tight">Help us improve Curio?</h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-subtle">
        With your OK we measure which products and suggestions shoppers find useful. No ads, nothing sold, and no names or contact details are used.{" "}
        <Link href="/policies/privacy" className="underline underline-offset-2 hover:text-fg">Privacy policy</Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => choose(false)} className="btn btn-ghost">Only essential</button>
        <button type="button" onClick={() => choose(true)} className="btn btn-ghost">Allow analytics</button>
      </div>
      {consent !== "unset" ? (
        <p className="mt-2 text-center text-[12.5px] text-subtle">Currently: {consent === "granted" ? "analytics allowed" : "only essential"}</p>
      ) : null}
    </section>
  );
}

/** Footer link that reopens the choice at any time. */
export function PrivacyChoicesButton({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={openConsentChoices} className={className}>Privacy choices</button>
  );
}
