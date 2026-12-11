import "server-only";
import { cache } from "react";
import { fromDoc, getDb } from "@/lib/db/client";
import type { SettingsVersion } from "@/lib/db/schema";
import { DEMO_MONEY_SETTINGS, SETTING_GROUPS, type MoneySettings, type SettingGroup } from "@/lib/domain/store-settings";

export interface ActiveMoneySettings {
  readonly values: MoneySettings;
  /** Groups whose values the business has confirmed. Everything else is a demo value. */
  readonly confirmed: ReadonlySet<SettingGroup>;
  /** Null while the store runs on the built-in demo values. */
  readonly versionId: string | null;
  readonly effectiveFrom: Date | null;
}

const BUILT_IN: ActiveMoneySettings = { values: DEMO_MONEY_SETTINGS, confirmed: new Set(), versionId: null, effectiveFrom: null };

function toActive(version: SettingsVersion): ActiveMoneySettings {
  // Older versions may lack a field added later; the demo value fills the gap.
  return {
    values: { ...DEMO_MONEY_SETTINGS, ...version.values },
    confirmed: new Set(version.confirmed.filter((group): group is SettingGroup => (SETTING_GROUPS as readonly string[]).includes(group))),
    versionId: version.id,
    effectiveFrom: version.effectiveFrom,
  };
}

/** The money settings in force at `at`: the newest version that has taken effect. */
export async function getMoneySettingsAt(at: Date): Promise<ActiveMoneySettings> {
  const db = await getDb();
  const doc = await db.settings.find({ key: "money", effectiveFrom: { $lte: at } }).sort({ effectiveFrom: -1, createdAt: -1 }).limit(1).next();
  return doc ? toActive(fromDoc<SettingsVersion>(doc)) : BUILT_IN;
}

/** The settings in force right now, read once per request. */
export const getMoneySettings = cache(async (): Promise<ActiveMoneySettings> => getMoneySettingsAt(new Date()));

/** Saved versions, newest first, including any scheduled for later. */
export async function listSettingsVersions(limit = 10): Promise<SettingsVersion[]> {
  const db = await getDb();
  const docs = await db.settings.find({ key: "money" }).sort({ effectiveFrom: -1, createdAt: -1 }).limit(limit).toArray();
  return docs.map((doc) => fromDoc<SettingsVersion>(doc));
}
