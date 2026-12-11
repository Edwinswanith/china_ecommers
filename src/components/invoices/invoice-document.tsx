import type { ReactNode } from "react";
import { DemoTag } from "@/components/ui/demo-tag";
import { countryName } from "@/lib/config/markets";
import type { Invoice, InvoiceParty } from "@/lib/db/schema";
import { formatMoney } from "@/lib/domain/money";
import { formatRate } from "@/lib/domain/store-settings";
import { formatDate } from "@/lib/format";
import { PrintButton } from "./print-button";

interface InvoiceDocumentProps {
  readonly invoice: Invoice;
  readonly orderNumber: string;
  readonly currency: string;
  /** A back link, shown above the invoice and left off the printout. */
  readonly back: ReactNode;
}

const SPECIMEN_TEXT = "Specimen, not a tax invoice";

function PartyBlock({ heading, party }: { heading: string; party: InvoiceParty }) {
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-wider text-subtle">{heading}</p>
      <p className="mt-1 font-semibold">{party.name}</p>
      <p className="text-[13.5px] text-subtle">{party.address}</p>
      <p className="mt-0.5 text-[13.5px]">GSTIN: {party.gstin ?? <span className="text-subtle">not registered</span>}</p>
    </div>
  );
}

/**
 * One seller's invoice, laid out for the screen and for print. While invoices
 * are specimens the mark is part of the document itself, so it is on every
 * printout and PDF too.
 */
export function InvoiceDocument({ invoice, orderNumber, currency, back }: InvoiceDocumentProps) {
  const money = (minor: number): string => formatMoney(minor, currency);
  const billTo = invoice.billTo;
  return (
    <div className="mx-auto max-w-4xl">
      <div className="invoice-chrome mb-5 flex flex-wrap items-center justify-between gap-3">
        {back}
        <PrintButton />
      </div>

      <article className="invoice-print relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] md:p-10" aria-labelledby="invoice-title">
        {invoice.specimen ? (
          <p aria-hidden="true" className="invoice-watermark pointer-events-none absolute inset-0 grid select-none place-items-center text-center text-[clamp(40px,9vw,96px)] font-black uppercase leading-none tracking-widest text-danger/10 [transform:rotate(-24deg)]">
            Specimen
          </p>
        ) : null}

        <header className="relative flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
          <div>
            <h1 id="invoice-title" className="display text-2xl md:text-3xl">{invoice.specimen ? "Invoice (specimen)" : "Tax invoice"}</h1>
            {invoice.specimen ? (
              <p className="mt-2 inline-flex items-center gap-2 rounded-lg border border-danger/40 bg-danger/5 px-3 py-1.5 text-[13.5px] font-semibold text-danger">
                {SPECIMEN_TEXT}
              </p>
            ) : null}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px]">
            <dt className="text-subtle">Invoice no.</dt>
            <dd className="num font-semibold">{invoice.number}</dd>
            <dt className="text-subtle">Date</dt>
            <dd>{formatDate(invoice.issuedAt)}</dd>
            <dt className="text-subtle">Order</dt>
            <dd className="num">{orderNumber}</dd>
            <dt className="text-subtle">Place of supply</dt>
            <dd>{invoice.placeOfSupply}</dd>
          </dl>
        </header>

        <div className="relative grid gap-6 border-b border-line py-6 sm:grid-cols-2">
          <PartyBlock heading="Sold by" party={invoice.seller} />
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-subtle">Bill to and ship to</p>
            <p className="mt-1 font-semibold">{billTo.fullName}</p>
            <p className="text-[13.5px] text-subtle">
              {[billTo.line1, billTo.line2, `${billTo.city}, ${billTo.state} ${billTo.postalCode}`, countryName(billTo.country)].filter(Boolean).join(", ")}
            </p>
          </div>
          {invoice.supplier ? <PartyBlock heading="Supplied by (vendor)" party={invoice.supplier} /> : null}
        </div>

        <div className="relative -mx-2 overflow-x-auto py-4">
          <table className="w-full min-w-[560px] text-[14px]">
            <caption className="sr-only">Items on this invoice, with taxable value and GST</caption>
            <thead>
              <tr className="border-b border-line text-left text-[12.5px] text-subtle">
                <th scope="col" className="px-2 py-2 font-semibold">Item</th>
                <th scope="col" className="px-2 py-2 font-semibold">HSN/SAC</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Qty</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Taxable value</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">GST</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {invoice.lines.map((line, index) => (
                <tr key={`${line.description}-${index}`}>
                  <td className="px-2 py-2.5">{line.description}</td>
                  <td className="num px-2 py-2.5">{line.tax.code}</td>
                  <td className="num px-2 py-2.5 text-right">{line.quantity}</td>
                  <td className="num px-2 py-2.5 text-right">{money(line.taxableMinor)}</td>
                  <td className="num px-2 py-2.5 text-right">{money(line.gstMinor)} <span className="text-subtle">({formatRate(line.tax.gstRateBps)})</span></td>
                  <td className="num px-2 py-2.5 text-right font-medium">{money(line.totalMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="relative grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-subtle">GST by rate</p>
            <ul className="mt-2 space-y-1 text-[13.5px]">
              {invoice.byRate.map((rate) => (
                <li key={rate.gstRateBps} className="num">
                  {formatRate(rate.gstRateBps)} on {money(rate.taxableMinor)}: {money(rate.gstMinor)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12.5px] text-subtle">Prices include GST. Whether GST is shown as IGST, or as CGST and SGST, depends on registration and is confirmed before launch.</p>
          </div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 self-start text-[14.5px]">
            <dt className="text-subtle">Taxable value</dt>
            <dd className="num text-right">{money(invoice.taxableMinor)}</dd>
            <dt className="text-subtle">GST</dt>
            <dd className="num text-right">{money(invoice.gstMinor)}</dd>
            <dt className="border-t border-line pt-2 font-semibold">Total</dt>
            <dd className="num border-t border-line pt-2 text-right text-[17px] font-bold">{money(invoice.totalMinor)}</dd>
          </dl>
        </div>

        {invoice.specimen ? (
          <footer className="relative mt-8 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-[12.5px] text-subtle">
            <DemoTag label="Specimen" title="Invoices become tax invoices once registration is in place." />
            {SPECIMEN_TEXT}. Tax codes, rates and business details are placeholders for the demo.
          </footer>
        ) : null}
      </article>
    </div>
  );
}
