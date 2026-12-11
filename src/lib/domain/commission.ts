import type { DraftItem, DraftShipment, OrderDraft } from "./cart";
import { resolveCommission, type CommissionResult, type MoneySettings } from "./store-settings";

/**
 * Commission is worked out once, when the order is placed, and stored on each
 * order line. Changing the rates later never changes an order already placed.
 *
 * Demo assumption (until the commission model is confirmed): commission is
 * taken from the item price only, and the delivery charge goes to the seller,
 * who pays for the parcel.
 */

export interface CommissionedItem extends DraftItem {
  readonly commission: CommissionResult;
}

export interface CommissionedShipment extends Omit<DraftShipment, "items"> {
  readonly items: readonly CommissionedItem[];
}

export interface CommissionedDraft extends Omit<OrderDraft, "shipments"> {
  readonly shipments: readonly CommissionedShipment[];
}

/** Adds each line's commission. `categoryOf` maps a product id to its collection id. */
export function withCommission(draft: OrderDraft, categoryOf: ReadonlyMap<string, string>, settings: MoneySettings): CommissionedDraft {
  return {
    ...draft,
    shipments: draft.shipments.map((shipment) => ({
      ...shipment,
      items: shipment.items.map((item) => ({
        ...item,
        commission: resolveCommission({ vendorId: shipment.vendorId, categoryId: categoryOf.get(item.productId) ?? "", lineTotalMinor: item.lineTotalMinor }, settings),
      })),
    })),
  };
}

export interface EarningsInputs {
  readonly itemsMinor: number;
  readonly commissionMinor: number;
  readonly deliveryMinor: number;
}

export interface Earnings extends EarningsInputs {
  /** What the seller is owed: items, less commission, plus the delivery charge they collected. */
  readonly sellerMinor: number;
  /** Commission as a share of item sales, or null with no sales. */
  readonly effectiveRate: number | null;
}

export function earningsOf(inputs: EarningsInputs): Earnings {
  return {
    ...inputs,
    sellerMinor: inputs.itemsMinor - inputs.commissionMinor + inputs.deliveryMinor,
    effectiveRate: inputs.itemsMinor > 0 ? inputs.commissionMinor / inputs.itemsMinor : null,
  };
}
