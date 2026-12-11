"use client";

import { CreditCard, Landmark, Lock, Smartphone, TimerReset, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { DemoTag } from "@/components/ui/demo-tag";
import { expireHoldNowAction, simulatePaymentAction } from "@/lib/actions/payments";
import { formatCountdown, PAYMENT_METHOD_LABELS, PAYMENT_METHODS, type PaymentMethod } from "@/lib/domain/payments";

const METHOD_ICONS: Readonly<Record<PaymentMethod, LucideIcon>> = { upi: Smartphone, card: CreditCard, netbanking: Landmark };
const METHOD_HINTS: Readonly<Record<PaymentMethod, string>> = {
  upi: "With a real provider you would approve the request in your UPI app.",
  card: "With a real provider you would enter your card details and confirm with your bank.",
  netbanking: "With a real provider you would sign in to your bank to approve the payment.",
};

interface PaymentSheetProps {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly totalLabel: string;
  /** When the stock hold ends, as an ISO time. */
  readonly holdExpiresAt: string;
  /** Why the last attempt failed, if it did. */
  readonly lastFailure: string | null;
}

/** Counts down to the end of the hold, refreshing the page when it runs out. */
function useCountdown(until: string): number {
  const [left, setLeft] = useState(() => Math.max(0, Date.parse(until) - Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => setLeft(Math.max(0, Date.parse(until) - Date.now())), 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  return left;
}

/**
 * The test-mode stand-in for a payment provider. It looks and behaves like a
 * real payment step, and says plainly that no money moves.
 */
export function PaymentSheet({ orderId, orderNumber, totalLabel, holdExpiresAt, lastFailure }: PaymentSheetProps) {
  const router = useRouter();
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [message, setMessage] = useState<string | null>(lastFailure ? `${lastFailure} Nothing was charged. You can try again.` : null);
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const left = useCountdown(holdExpiresAt);
  const expired = left === 0;

  useEffect(() => {
    if (expired) router.refresh();
  }, [expired, router]);

  const pay = (outcome: "succeeded" | "failed"): void => {
    setMessage(null);
    startTransition(async () => {
      const result = await simulatePaymentAction({ orderId, outcome, method });
      if (result.ok) {
        setDone(true);
        window.scrollTo({ top: 0, behavior: "instant" });
        router.push(`/orders/${orderId}?placed=1`);
        return;
      }
      setMessage(result.message);
      if (result.reason === "expired") router.refresh();
    });
  };

  const expireNow = (): void => {
    startTransition(async () => {
      await expireHoldNowAction({ orderId });
      router.refresh();
    });
  };

  const busy = pending || done;
  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-7" aria-labelledby="pay-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="pay-heading" className="text-[20px] font-bold tracking-tight">Pay for your order</h1>
        <DemoTag label="Test mode" title="This page stands in for the payment provider. No real money moves." />
      </div>
      <p className="mt-1 text-[14px] text-subtle">Order <span className="num">{orderNumber}</span></p>

      <p className="num mt-5 text-[2.2rem] font-bold leading-none tracking-tight">{totalLabel}</p>
      <p className={`mt-2 flex items-center gap-1.5 text-[13.5px] ${left < 3 * 60_000 ? "font-semibold text-danger" : "text-subtle"}`} aria-live="off">
        <TimerReset size={15} aria-hidden="true" />
        Your items are held for <span className="num">{formatCountdown(left)}</span>
      </p>

      <fieldset className="mt-6">
        <legend className="mb-2 text-[14.5px] font-semibold">Pay with</legend>
        <div className="grid grid-cols-3 gap-2">
          {PAYMENT_METHODS.map((m) => {
            const Icon = METHOD_ICONS[m];
            const active = m === method;
            return (
              <label key={m} className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[13.5px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${active ? "border-brand bg-brand/5 text-fg" : "border-line text-subtle hover:bg-muted"}`}>
                <input type="radio" name="method" value={m} checked={active} onChange={() => setMethod(m)} className="sr-only" />
                <Icon size={20} aria-hidden="true" />
                {PAYMENT_METHOD_LABELS[m]}
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-[13px] text-subtle">{METHOD_HINTS[method]}</p>
      </fieldset>

      {message ? (
        <p role="alert" className="animate-fade mt-5 rounded-xl bg-red-50 p-3.5 text-[14px] font-medium text-danger">{message}</p>
      ) : null}

      <button type="button" onClick={() => pay("succeeded")} disabled={busy || expired} className="btn btn-primary btn-lg mt-6 w-full">
        <Lock size={16} aria-hidden="true" /> {done ? "Payment received…" : pending ? "Confirming your payment…" : `Pay ${totalLabel}`}
      </button>
      <button type="button" onClick={() => pay("failed")} disabled={busy || expired} className="btn btn-ghost mt-2 w-full">
        Simulate a failed payment
      </button>
      <Link href={`/orders/${orderId}`} className="mt-3 block text-center text-[14px] font-semibold text-brand hover:underline">
        Pay later
      </Link>

      <details className="mt-6 rounded-xl bg-muted p-3 text-[13.5px]">
        <summary className="cursor-pointer font-semibold">Test-mode tools</summary>
        <p className="mt-2 text-subtle">If nobody pays within fifteen minutes, the order is cancelled and the items go back on sale. You can see that happen now instead of waiting.</p>
        <button type="button" onClick={expireNow} disabled={busy} className="btn btn-ghost btn-sm mt-2">End the hold now</button>
      </details>
    </section>
  );
}
