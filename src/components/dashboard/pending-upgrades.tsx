import Link from "next/link";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { decideUpgradeAction } from "@/lib/actions/upgrades";
import type { PendingUpgrade } from "@/lib/data/upgrades";
import { formatMoney } from "@/lib/domain/money";

const REJECT_REASONS = ["Not a real upgrade of this product", "Benefit is unclear or misleading", "Price gap too large to be useful", "Other"] as const;

/** Vendor upgrade suggestions waiting for the store team. Hidden when there are none. */
export function PendingUpgrades({ items }: { items: readonly PendingUpgrade[] }) {
  if (items.length === 0) return null;
  return (
    <section className="panel mb-6" aria-labelledby="pending-upgrades-heading">
      <h2 id="pending-upgrades-heading" className="border-b border-line px-5 py-4 text-[16px] font-bold tracking-tight">
        Upgrade suggestions to review <span className="num ml-1 rounded-full bg-brand px-2 py-0.5 text-[12px] text-on-brand">{items.length}</span>
      </h2>
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 text-[14.5px]">
              <p>
                <Link href={`/products/${item.base.slug}`} className="font-semibold hover:text-brand">{item.base.name}</Link>
                <span className="text-subtle"> → </span>
                <Link href={`/products/${item.upgrade.slug}`} className="font-semibold hover:text-brand">{item.upgrade.name}</Link>
              </p>
              <p className="mt-1 text-[13.5px] text-subtle">
                Shoppers would see: <span className="text-fg">+{formatMoney(item.upgrade.priceMinor - item.base.priceMinor, item.base.currency)} · {item.benefit}</span> · from {item.vendorName}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <ConfirmAction action={decideUpgradeAction} fields={{ upgradeLinkId: item.id, decision: "approve" }} label="Approve" doneMessage="Approved. It now shows on the product page." />
              <ConfirmAction
                action={decideUpgradeAction}
                fields={{ upgradeLinkId: item.id, decision: "reject" }}
                label="Reject"
                confirm={{ question: "Reject this suggestion?", yes: "Yes, reject", reasons: REJECT_REASONS }}
                doneMessage="Rejected. The vendor can see the reason."
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
