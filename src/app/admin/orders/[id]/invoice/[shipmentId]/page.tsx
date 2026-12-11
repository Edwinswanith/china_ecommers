import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { InvoiceDocument } from "@/components/invoices/invoice-document";
import { requireAdmin } from "@/lib/auth/guards";
import { getInvoiceView } from "@/lib/data/invoices";

export const metadata: Metadata = { title: "Invoice" };

interface PageProps {
  params: Promise<{ id: string; shipmentId: string }>;
}

export default async function AdminInvoicePage({ params }: PageProps) {
  await requireAdmin();
  const { id, shipmentId } = await params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(shipmentId).success) notFound();
  const view = await getInvoiceView(id, shipmentId);
  if (!view) notFound();
  return (
    <InvoiceDocument
      {...view}
      back={<Link href={`/admin/orders/${id}`} className="inline-flex items-center gap-1 text-[14px] font-medium text-subtle transition-colors hover:text-fg">← Back to order</Link>}
    />
  );
}
