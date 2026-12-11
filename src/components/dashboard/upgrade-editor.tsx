"use client";

import { ArrowUpRight } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { FormMessage } from "@/components/forms/form-message";
import { proposeUpgradeAction, removeUpgradeAction } from "@/lib/actions/upgrades";
import type { ProductUpgrade } from "@/lib/db/schema";
import { formatMoney } from "@/lib/domain/money";
import { MAX_BENEFIT_LENGTH } from "@/lib/domain/upgrades";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form-state";

export interface UpgradeChoice {
  readonly id: string;
  readonly name: string;
  readonly priceMinor: number;
  readonly currency: string;
}

interface UpgradeEditorProps {
  readonly productId: string;
  readonly productPriceMinor: number;
  readonly currency: string;
  /** The vendor's other products that cost more than this one. */
  readonly choices: readonly UpgradeChoice[];
  readonly current: ProductUpgrade | null;
}

const STATUS_TEXT: Readonly<Record<ProductUpgrade["status"], { label: string; className: string }>> = {
  pending: { label: "Waiting for approval", className: "bg-amber-100 text-amber-900" },
  approved: { label: "Live on your product page", className: "bg-ok-soft text-ok" },
  rejected: { label: "Not approved", className: "bg-red-50 text-danger" },
};

/**
 * Lets a vendor suggest a better version of this product, shown on its page
 * as "Upgrade: … +₹X · benefit" once the store team approves it.
 */
export function UpgradeEditor({ productId, productPriceMinor, currency, choices, current }: UpgradeEditorProps) {
  const [state, setState] = useState<FormState>(EMPTY_FORM_STATE);
  const [pending, startTransition] = useTransition();
  // Controlled fields and a plain submit handler, so a rejected submit never clears what the vendor typed.
  const [upgradeId, setUpgradeId] = useState(current?.upgradeId ?? "");
  const [benefit, setBenefit] = useState(current?.benefit ?? "");
  const chosen = choices.find((c) => c.id === upgradeId);

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => setState(await proposeUpgradeAction(EMPTY_FORM_STATE, formData)));
  };

  return (
    <section className="panel mt-6 p-5 md:p-6" aria-labelledby="upgrade-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="upgrade-heading" className="flex items-center gap-2 text-[17px] font-bold tracking-tight"><ArrowUpRight size={18} className="text-brand" aria-hidden="true" /> Upgrade suggestion</h2>
        {current ? <span className={`rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${STATUS_TEXT[current.status].className}`}>{STATUS_TEXT[current.status].label}</span> : null}
      </div>
      <p className="mt-1.5 max-w-2xl text-[14px] text-subtle">Point shoppers to a better version of this product. They see the price difference and one clear benefit, and choose for themselves.</p>
      {current?.status === "rejected" && current.decisionNote ? <p className="mt-3 rounded-xl bg-red-50 p-3 text-[13.5px] text-danger">Reason: {current.decisionNote}. Change it and send again.</p> : null}

      {choices.length === 0 ? (
        <p className="mt-4 rounded-xl bg-muted p-4 text-[14px] text-subtle">You have no other product that costs more than this one, so there is nothing to suggest yet.</p>
      ) : (
        <form onSubmit={submit} className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <input type="hidden" name="productId" value={productId} />
          <div>
            <label htmlFor="upgradeId" className="field-label">Upgrade product</label>
            <select id="upgradeId" name="upgradeId" required className="input" value={upgradeId} onChange={(e) => setUpgradeId(e.target.value)}>
              <option value="" disabled>Choose a product</option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>{c.name} (+{formatMoney(c.priceMinor - productPriceMinor, currency)})</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="benefit" className="field-label">Main benefit</label>
            <input
              id="benefit"
              name="benefit"
              required
              maxLength={MAX_BENEFIT_LENGTH}
              placeholder="e.g. 2× battery and remote"
              className="input"
              value={benefit}
              onChange={(e) => setBenefit(e.target.value)}
              aria-describedby="benefit-count"
              aria-invalid={state.fieldErrors?.benefit ? true : undefined}
            />
            <p id="benefit-count" className="mt-1 text-right text-[12px] text-subtle">{benefit.trim().length}/{MAX_BENEFIT_LENGTH}</p>
          </div>
          <button type="submit" disabled={pending} className="btn btn-primary md:mb-6">{pending ? "Sending…" : current ? "Send changes" : "Send for approval"}</button>
          {chosen && benefit.trim() ? (
            <p className="text-[13.5px] text-subtle md:col-span-3">
              Shoppers will see: <strong className="text-fg">Upgrade: {chosen.name} · +{formatMoney(chosen.priceMinor - productPriceMinor, currency)} · {benefit.trim()}</strong>
            </p>
          ) : null}
          <div className="md:col-span-3"><FormMessage state={state} /></div>
        </form>
      )}
      {current ? (
        <form action={removeUpgradeAction} className="mt-2">
          <input type="hidden" name="productId" value={productId} />
          <button type="submit" className="text-[13.5px] font-medium text-subtle underline underline-offset-2 hover:text-danger">Remove suggestion</button>
        </form>
      ) : null}
    </section>
  );
}
