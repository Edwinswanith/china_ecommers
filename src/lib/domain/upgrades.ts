/**
 * "Upgrade" suggestions: a vendor links a product to a better version of it,
 * with one concrete benefit, and an admin approves the link. Shown only when
 * the upgrade is genuinely dearer, live and in stock, never chosen for the shopper.
 */
export const MAX_BENEFIT_LENGTH = 60;

export interface UpgradeCandidate {
  readonly priceMinor: number;
  readonly currency: string;
  readonly stock: number;
  readonly live: boolean;
}

export function upgradeOffer(
  base: { readonly priceMinor: number; readonly currency: string },
  upgrade: UpgradeCandidate,
): { readonly differenceMinor: number } | null {
  if (!upgrade.live || upgrade.stock <= 0 || upgrade.currency !== base.currency) return null;
  const differenceMinor = upgrade.priceMinor - base.priceMinor;
  return differenceMinor > 0 ? { differenceMinor } : null;
}

/** The benefit line as shown, e.g. "2× battery and remote". Null when unusable. */
export function normaliseBenefit(text: string): string | null {
  const cleaned = text.trim().replace(/\s+/g, " ");
  return cleaned.length > 0 && cleaned.length <= MAX_BENEFIT_LENGTH ? cleaned : null;
}
