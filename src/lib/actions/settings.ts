"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { recordAudit } from "@/lib/data/audit";
import { getMoneySettings } from "@/lib/data/settings";
import { getDb, newId } from "@/lib/db/client";
import { dayKeyOf } from "@/lib/domain/analytics";
import { FIELD, parseSettingsForm } from "@/lib/domain/settings-form";
import { describeSettingsChanges, SETTING_GROUP_LABELS, settingsSnapshot, type SettingGroup } from "@/lib/domain/store-settings";
import type { FormState } from "@/lib/form-state";

type Snapshot = Record<string, string | number | null>;

/** Only the fields that differ, so the audit log shows the change and not the whole record. */
function changedFields(before: Snapshot, after: Snapshot): { before: Snapshot; after: Snapshot } {
  const keys = Object.keys(after).filter((key) => before[key] !== after[key]);
  return { before: Object.fromEntries(keys.map((k) => [k, before[k]])), after: Object.fromEntries(keys.map((k) => [k, after[k]])) };
}

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

/**
 * Save the money settings as a new version. Old versions are kept, so orders
 * already placed keep the figures they were priced with.
 */
export async function saveMoneySettingsAction(formData: FormData): Promise<FormState> {
  const session = await requireAdmin();
  const db = await getDb();
  const [categories, vendors, current] = await Promise.all([
    db.categories.find({}, { projection: { name: 1 } }).toArray(),
    db.vendors.find({}, { projection: { name: 1 } }).toArray(),
    getMoneySettings(),
  ]);

  const fields: Record<string, string> = {};
  for (const [key, value] of formData.entries()) if (typeof value === "string" && key !== FIELD.confirm) fields[key] = value;
  const now = new Date();
  const parsed = parseSettingsForm({
    fields,
    confirmed: formData.getAll(FIELD.confirm).filter((v): v is string => typeof v === "string"),
    categoryIds: categories.map((c) => c._id),
    vendorIds: vendors.map((v) => v._id),
    today: dayKeyOf(now),
    now,
  });
  if (!parsed.ok) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: parsed.fieldErrors };

  const names = { categories: new Map(categories.map((c) => [c._id, c.name])), vendors: new Map(vendors.map((v) => [v._id, v.name])) };
  const changes = describeSettingsChanges(current.values, parsed.values, names);
  const confirmChanges = (Object.keys(SETTING_GROUP_LABELS) as SettingGroup[]).flatMap((group) => {
    const was = current.confirmed.has(group);
    const is = parsed.confirmed.includes(group);
    return was === is ? [] : [`${SETTING_GROUP_LABELS[group]} marked as ${is ? "confirmed" : "demo values"}`];
  });
  const scheduled = parsed.effectiveFrom.getTime() > now.getTime();
  const summary = [...changes, ...confirmChanges];
  if (summary.length === 0 && !scheduled) return { ok: true, message: "Nothing changed." };

  const id = newId();
  await db.settings.insertOne({
    _id: id,
    key: "money",
    values: parsed.values,
    confirmed: parsed.confirmed,
    effectiveFrom: parsed.effectiveFrom,
    createdAt: now,
    createdById: session.userId,
    createdByName: session.name,
  });
  const when = scheduled ? `from ${dateFormat.format(parsed.effectiveFrom)}` : "now";
  await recordAudit(session, {
    action: "settings.changed",
    targetType: "settings",
    targetId: id,
    targetLabel: "Money settings",
    ...changedFields(settingsSnapshot(current.values, current.confirmed), settingsSnapshot(parsed.values, parsed.confirmed)),
    reason: `${summary.length > 0 ? summary.join("; ") : "Same values re-saved"} (takes effect ${when})`,
  });

  // Prices, totals and policy text all read these settings.
  revalidatePath("/", "layout");
  return { ok: true, message: scheduled ? `Saved. The changes take effect ${when}.` : "Saved. New orders use these settings from now on." };
}
