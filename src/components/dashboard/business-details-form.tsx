"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { TextAreaField, TextField } from "@/components/forms/field";
import { saveBusinessDetailsAction } from "@/lib/actions/vendor-profile";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form-state";

interface BusinessDetailsFormProps {
  readonly address: string;
  readonly gstin: string;
}

export function BusinessDetailsForm({ address, gstin }: BusinessDetailsFormProps) {
  const router = useRouter();
  const [state, setState] = useState<FormState>(EMPTY_FORM_STATE);
  const [pending, startTransition] = useTransition();
  const errors = state.fieldErrors ?? {};

  // Submit by hand rather than through a form action, so typed values stay put if the server rejects them.
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveBusinessDetailsAction(formData);
      setState(result);
      if (result.ok) router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="panel max-w-2xl space-y-5 p-5 md:p-6">
      <TextAreaField label="Business address" name="address" rows={3} maxLength={300} required defaultValue={address} hint="Street, district, city, province and country. Shown to shoppers on your product pages and printed on invoices." error={errors.address} />
      <TextField label="GSTIN (optional)" name="gstin" maxLength={15} defaultValue={gstin} autoCapitalize="characters" hint="Only if your business is registered for GST in India." error={errors.gstin} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save details"}</button>
        {state.message ? (
          <p role={state.ok ? "status" : "alert"} className={`text-[14px] font-medium ${state.ok ? "text-ok" : "text-danger"}`}>{state.message}</p>
        ) : null}
      </div>
    </form>
  );
}
