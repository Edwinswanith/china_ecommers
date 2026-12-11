import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { InvoiceDocument } from "@/components/invoices/invoice-document";
import { requireVendor } from "@/lib/auth/guards";
import { getInvoiceView } from "@/lib/data/invoices";
import { getVendorOrder } from "@/lib/data/vendor";

export const metadata: Metadata = { title: "Invoice" };

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function VendorInvoicePage({ params }: PageProps) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // Scoped to this vendor, and only once paid: a vendor never sees another seller's invoice.
  const shipment = await getVendorOrder(id, vendor.id);
  if (!shipment) notFound();
  const view = await getInvoiceView(shipment.orderId, id);
  if (!view) notFound();
  return (
    <InvoiceDocument
      {...view}
      back={<Link href={`/vendor/orders/${id}`} className="inline-flex items-center gap-1 text-[14px] font-medium text-subtle transition-colors hover:text-fg">← Back to order</Link>}
    />
  );
}
