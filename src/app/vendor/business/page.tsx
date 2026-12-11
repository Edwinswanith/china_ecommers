import type { Metadata } from "next";
import { BusinessDetailsForm } from "@/components/dashboard/business-details-form";
import { PageHeader } from "@/components/dashboard/shell";
import { requireVendor } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Business details" };

export default async function BusinessDetailsPage() {
  const { vendor } = await requireVendor();
  return (
    <>
      <PageHeader eyebrow="Shown to shoppers and on invoices" title="Business details" />
      {vendor.address?.trim() ? null : (
        <p className="mb-5 max-w-2xl rounded-xl bg-amber-50 p-4 text-[14.5px] text-amber-900">
          Add your business address to publish products. Shoppers in India must be able to see who is selling to them and from where.
        </p>
      )}
      <BusinessDetailsForm address={vendor.address ?? ""} gstin={vendor.gstin ?? ""} />
    </>
  );
}
