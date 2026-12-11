import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/shell";
import { MoneySettingsForm } from "@/components/dashboard/money-settings-form";
import { Badge } from "@/components/status-badge";
import { DemoTag } from "@/components/ui/demo-tag";
import { requireAdmin } from "@/lib/auth/guards";
import { getMoneySettings, listSettingsVersions } from "@/lib/data/settings";
import { getDb } from "@/lib/db/client";
import { addDays, dayKeyOf } from "@/lib/domain/analytics";
import { MAX_SCHEDULE_DAYS } from "@/lib/domain/settings-form";
import { formatRate, SETTING_GROUPS } from "@/lib/domain/store-settings";
import { formatMoney } from "@/lib/domain/money";

export const metadata: Metadata = { title: "Settings" };

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function AdminSettingsPage() {
  await requireAdmin();
  const db = await getDb();
  const [active, versions, categories, vendors] = await Promise.all([
    getMoneySettings(),
    listSettingsVersions(),
    db.categories.find({}, { projection: { name: 1, sort: 1 } }).sort({ sort: 1 }).toArray(),
    db.vendors.find({}, { projection: { name: 1 } }).sort({ name: 1 }).toArray(),
  ]);
  const today = dayKeyOf(new Date());
  const allConfirmed = SETTING_GROUPS.every((group) => active.confirmed.has(group));
  // The version in force is the newest that has started, so anything starting after it is still to come.
  const inForceFrom = active.effectiveFrom?.getTime() ?? Number.NEGATIVE_INFINITY;

  return (
    <>
      <PageHeader eyebrow="Store settings" title="Money" />
      {allConfirmed ? null : (
        <p className="mb-5 flex max-w-3xl flex-wrap items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
          <DemoTag />
          Sections marked like this hold placeholder figures for the demo. Replace them with the real figures and tick “These are our real figures” before launch.
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <MoneySettingsForm
          values={active.values}
          confirmed={[...active.confirmed]}
          categories={categories.map((c) => ({ id: c._id, name: c.name }))}
          vendors={vendors.map((v) => ({ id: v._id, name: v.name }))}
          minDate={addDays(today, 1)}
          maxDate={addDays(today, MAX_SCHEDULE_DAYS)}
        />
        <aside className="panel h-fit p-5" aria-labelledby="history-heading">
          <h2 id="history-heading" className="text-[16px] font-bold tracking-tight">Saved versions</h2>
          {versions.length === 0 ? (
            <p className="mt-2 text-[14px] text-subtle">None yet. The store is using the built-in demo figures.</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {versions.map((version) => {
                const scheduled = version.effectiveFrom.getTime() > inForceFrom;
                const inForce = version.id === active.versionId;
                return (
                  <li key={version.id} className="border-t border-line pt-3 text-[13.5px] first:border-t-0 first:pt-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{dateTime.format(version.effectiveFrom)}</span>
                      {inForce ? <Badge tone="ok">In force</Badge> : scheduled ? <Badge tone="signal">Scheduled</Badge> : null}
                    </div>
                    <p className="num mt-1 text-subtle">
                      {formatMoney(version.values.shippingPerSellerMinor, "INR")} a seller · {formatRate(version.values.defaultCommissionBps)} commission
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-subtle">By {version.createdByName}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </aside>
      </div>
    </>
  );
}
