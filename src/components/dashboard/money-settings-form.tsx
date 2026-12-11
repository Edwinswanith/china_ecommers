"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { SelectField, TextField } from "@/components/forms/field";
import { DemoTag } from "@/components/ui/demo-tag";
import { saveMoneySettingsAction } from "@/lib/actions/settings";
import { FIELD } from "@/lib/domain/settings-form";
import { SETTING_GROUP_LABELS, type MoneySettings, type SettingGroup } from "@/lib/domain/store-settings";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form-state";

interface Option {
  readonly id: string;
  readonly name: string;
}

interface MoneySettingsFormProps {
  readonly values: MoneySettings;
  readonly confirmed: readonly SettingGroup[];
  readonly categories: readonly Option[];
  readonly vendors: readonly Option[];
  /** Tomorrow and the last allowed day, for the schedule date picker. */
  readonly minDate: string;
  readonly maxDate: string;
}

const rupees = (minor: number | null): string => (minor === null ? "" : String(minor / 100));
const percent = (bps: number | undefined): string => (bps === undefined ? "" : String(bps / 100));

function GroupHeading({ group, confirmed, children }: { group: SettingGroup; confirmed: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 id={`${group}-heading`} className="flex flex-wrap items-center gap-2 text-[16px] font-bold tracking-tight">
        {SETTING_GROUP_LABELS[group]}
        {confirmed ? null : <DemoTag />}
      </h2>
      {children}
    </div>
  );
}

function ConfirmBox({ group, defaultChecked }: { group: SettingGroup; defaultChecked: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[13.5px] font-medium">
      <input type="checkbox" name={FIELD.confirm} value={group} defaultChecked={defaultChecked} className="h-4 w-4 accent-[var(--brand)]" />
      These are our real figures
    </label>
  );
}

export function MoneySettingsForm({ values, confirmed, categories, vendors, minDate, maxDate }: MoneySettingsFormProps) {
  const router = useRouter();
  const [state, setState] = useState<FormState>(EMPTY_FORM_STATE);
  const [pending, startTransition] = useTransition();
  const [dutyMode, setDutyMode] = useState(values.dutyMode);
  const [sellerOfRecord, setSellerOfRecord] = useState(values.sellerOfRecord);
  const [when, setWhen] = useState<"now" | "date">("now");
  const errors = state.fieldErrors ?? {};
  const isConfirmed = (group: SettingGroup): boolean => confirmed.includes(group);

  // Submit by hand rather than through a form action, so typed values stay put if the server rejects them.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveMoneySettingsAction(formData);
      setState(result);
      if (result.ok) router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <section className="panel p-5" aria-labelledby="shipping-heading">
        <GroupHeading group="shipping" confirmed={isConfirmed("shipping")}>
          <ConfirmBox group="shipping" defaultChecked={isConfirmed("shipping")} />
        </GroupHeading>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Delivery charge per seller (₹)" name={FIELD.shipping} defaultValue={rupees(values.shippingPerSellerMinor)} inputMode="decimal" required error={errors[FIELD.shipping]} hint="Each seller ships a separate parcel, so a cart with two sellers pays this twice. Use 0 for free delivery." />
          <TextField label="Free delivery when items reach (₹, optional)" name={FIELD.threshold} defaultValue={rupees(values.freeShippingThresholdMinor)} inputMode="decimal" error={errors[FIELD.threshold]} hint="Leave empty if delivery is never free." />
        </div>
      </section>

      <section className="panel p-5" aria-labelledby="duties-heading">
        <GroupHeading group="duties" confirmed={isConfirmed("duties")}>
          <ConfirmBox group="duties" defaultChecked={isConfirmed("duties")} />
        </GroupHeading>
        <fieldset>
          <legend className="sr-only">How customs duties are charged</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ["included", "Included in prices", "Shoppers pay exactly the listed price. Product pages say “Duties included”."],
              ["estimated", "Estimated at checkout", "An estimate is added to the total as a separate line."],
            ] as const).map(([mode, title, body]) => (
              <label key={mode} className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors ${dutyMode === mode ? "border-brand bg-brand/5" : "border-line hover:bg-muted"}`}>
                <input type="radio" name={FIELD.dutyMode} value={mode} checked={dutyMode === mode} onChange={() => setDutyMode(mode)} className="mt-1 h-4 w-4 accent-[var(--brand)]" />
                <span>
                  <span className="block text-[14.5px] font-semibold">{title}</span>
                  <span className="mt-0.5 block text-[13px] text-subtle">{body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={`mt-4 max-w-xs ${dutyMode === "estimated" ? "" : "hidden"}`}>
          <TextField label="Estimated duty rate (%)" name={FIELD.dutyRate} defaultValue={percent(values.dutyRateBps)} inputMode="decimal" error={errors[FIELD.dutyRate]} />
        </div>
      </section>

      <section className="panel p-5" aria-labelledby="commission-heading">
        <GroupHeading group="commission" confirmed={isConfirmed("commission")}>
          <ConfirmBox group="commission" defaultChecked={isConfirmed("commission")} />
        </GroupHeading>
        <div className="max-w-xs">
          <TextField label="Default commission (%)" name={FIELD.commission} defaultValue={percent(values.defaultCommissionBps)} inputMode="decimal" required error={errors[FIELD.commission]} hint="Taken from the item price of every sale." />
        </div>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <fieldset>
            <legend className="mb-1 text-[14.5px] font-semibold">By collection</legend>
            <p className="mb-3 text-[13px] text-subtle">Leave empty to use the default.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {categories.map((c) => (
                <TextField key={c.id} label={`${c.name} (%)`} name={FIELD.category(c.id)} defaultValue={percent(values.categoryCommissionBps[c.id])} inputMode="decimal" placeholder="Default" error={errors[FIELD.category(c.id)]} />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1 text-[14.5px] font-semibold">By vendor</legend>
            <p className="mb-3 text-[13px] text-subtle">A vendor rate beats the collection rate. Leave empty to use those.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {vendors.map((v) => (
                <TextField key={v.id} label={`${v.name} (%)`} name={FIELD.vendor(v.id)} defaultValue={percent(values.vendorCommissionBps[v.id])} inputMode="decimal" placeholder="Default" error={errors[FIELD.vendor(v.id)]} />
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="panel p-5" aria-labelledby="invoices-heading">
        <GroupHeading group="invoices" confirmed={isConfirmed("invoices")}>
          <ConfirmBox group="invoices" defaultChecked={isConfirmed("invoices")} />
        </GroupHeading>
        <fieldset>
          <legend className="mb-3 text-[14.5px] font-semibold">Who is the seller on invoices?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ["vendor", "Each vendor", "The vendor's name, address and GSTIN head the invoice. Curio appears as the marketplace."],
              ["marketplace", "Curio", "Curio's details head every invoice, and the vendor is named as the supplier."],
            ] as const).map(([value, title, body]) => (
              <label key={value} className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors ${sellerOfRecord === value ? "border-brand bg-brand/5" : "border-line hover:bg-muted"}`}>
                <input type="radio" name={FIELD.sellerOfRecord} value={value} checked={sellerOfRecord === value} onChange={() => setSellerOfRecord(value)} className="mt-1 h-4 w-4 accent-[var(--brand)]" />
                <span>
                  <span className="block text-[14.5px] font-semibold">{title}</span>
                  <span className="mt-0.5 block text-[13px] text-subtle">{body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-3 text-[13px] text-subtle">Invoices are specimens until tax registration is in place, and always carry a “Specimen, not a tax invoice” mark. Invoices already issued keep the layout they were issued with.</p>
      </section>

      <section className="panel p-5" aria-labelledby="when-heading">
        <h2 id="when-heading" className="mb-3 text-[16px] font-bold tracking-tight">When do these take effect?</h2>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[14.5px]">
            <input type="radio" name={FIELD.when} value="now" checked={when === "now"} onChange={() => setWhen("now")} className="h-4 w-4 accent-[var(--brand)]" />
            Now, for new orders
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[14.5px]">
            <input type="radio" name={FIELD.when} value="date" checked={when === "date"} onChange={() => setWhen("date")} className="h-4 w-4 accent-[var(--brand)]" />
            From a later date
          </label>
        </div>
        {when === "date" ? (
          <div className="mt-3 max-w-xs">
            <TextField label="Start date" name={FIELD.date} type="date" min={minDate} max={maxDate} defaultValue={minDate} required error={errors[FIELD.date]} hint="Starts at midnight India time." />
          </div>
        ) : null}
        <p className="mt-3 text-[13px] text-subtle">Orders already placed always keep the charges and commission they were placed with.</p>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </button>
        {state.message ? (
          <p role={state.ok ? "status" : "alert"} className={`text-[14px] font-medium ${state.ok ? "text-ok" : "text-danger"}`}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
