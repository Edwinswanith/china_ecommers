import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { InvoiceDocument } from "@/components/invoices/invoice-document";
import { getOrderViewer } from "@/lib/auth/guest-orders";
import { getInvoiceView } from "@/lib/data/invoices";
import { viewerOwnsOrder } from "@/lib/data/orders";

export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

interface PageProps {
  params: Promise<{ id: string; shipmentId: string }>;
}

export default async function CustomerInvoicePage({ params }: PageProps) {
  const { id, shipmentId } = await params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(shipmentId).success) notFound();
  const { session, viewer } = await getOrderViewer();
  if (!(await viewerOwnsOrder(id, viewer))) {
    if (!session) redirect(`/login?next=${encodeURIComponent(`/orders/${id}/invoice/${shipmentId}`)}`);
    notFound();
  }
  const view = await getInvoiceView(id, shipmentId);
  if (!view) notFound();
  return (
    <div className="shell py-8 md:py-10">
      <InvoiceDocument
        {...view}
        back={<Link href={`/orders/${id}`} className="inline-flex items-center gap-1 text-[14px] font-medium text-subtle transition-colors hover:text-fg"><ChevronLeft size={16} aria-hidden="true" /> Back to order</Link>}
      />
    </div>
  );
}
