import "server-only";
import { VENDOR_COUNTRIES } from "@/lib/config/markets";
import { byId, fromDoc, getDb, isDuplicateKeyError, newId, withTransaction, type Db, type Tx } from "@/lib/db/client";
import type { Invoice, Order, OrderItem, VendorOrder } from "@/lib/db/schema";
import { composeInvoice, invoiceNumber, taxCodeFor } from "@/lib/domain/invoices";
import { getMoneySettingsAt } from "./settings";

/** False until tax registration is in place. While false, every invoice is a specimen and carries the mark. */
export const INVOICES_ARE_LIVE = false;

/** Take the next number in a seller's series for a financial year. Runs inside the invoice's transaction, so a failed insert gives the number back. */
async function nextSequence(db: Db, series: string, year: string, session: Tx): Promise<number> {
  const counter = await db.invoiceCounters.findOneAndUpdate({ _id: `${series}:${year}` }, { $inc: { sequence: 1 } }, { upsert: true, returnDocument: "after", session });
  if (!counter) throw new Error(`Could not number an invoice in series ${series}:${year}.`);
  return counter.sequence;
}

/**
 * Issue the missing invoices for a paid order: one per seller. Safe to call
 * any number of times; an invoice that already exists is left alone. Called
 * when payment is confirmed, and again whenever an invoice is opened, so
 * orders paid before invoices existed get theirs on first view.
 */
export async function issueInvoicesForOrder(orderId: string): Promise<void> {
  const db = await getDb();
  const orderDoc = await db.orders.findOne({ _id: orderId, paymentStatus: "paid" });
  if (!orderDoc) return;
  const order = fromDoc<Order>(orderDoc);
  const [shipmentDocs, existing] = await Promise.all([
    db.vendorOrders.find({ orderId }).toArray(),
    db.invoices.find({ orderId }, { projection: { vendorOrderId: 1 } }).toArray(),
  ]);
  const issued = new Set(existing.map((invoice) => invoice.vendorOrderId));
  const missing = shipmentDocs.map((doc) => fromDoc<VendorOrder>(doc)).filter((shipment) => !issued.has(shipment.id));
  if (missing.length === 0) return;

  const issuedAt = order.paidAt ?? order.createdAt;
  const [settings, itemDocs, vendors] = await Promise.all([
    getMoneySettingsAt(issuedAt),
    db.orderItems.find({ vendorOrderId: { $in: missing.map((s) => s.id) } }).toArray(),
    byId(db.vendors, missing.map((s) => s.vendorId)),
  ]);
  const items = itemDocs.map((doc) => fromDoc<OrderItem>(doc));
  const products = await byId(db.products, items.map((item) => item.productId));
  const categories = await byId(db.categories, [...products.values()].map((p) => p.categoryId));

  for (const shipment of missing) {
    const vendor = vendors.get(shipment.vendorId);
    if (!vendor) continue;
    const composed = composeInvoice({
      sellerOfRecord: settings.values.sellerOfRecord,
      vendor: { ...vendor, countryName: VENDOR_COUNTRIES[vendor.countryCode] ?? vendor.countryCode },
      items: items
        .filter((item) => item.vendorOrderId === shipment.id)
        .map((item) => {
          const product = products.get(item.productId);
          const slug = product ? (categories.get(product.categoryId)?.slug ?? "") : "";
          return { description: item.name, tax: taxCodeFor(product ?? {}, slug), quantity: item.quantity, unitPriceMinor: item.unitPriceMinor };
        }),
      deliveryMinor: shipment.shippingMinor ?? 0,
      issuedAt,
    });
    try {
      await withTransaction(db, async (session) => {
        const sequence = await nextSequence(db, composed.series, composed.financialYear, session);
        const { prefix, ...rest } = composed;
        await db.invoices.insertOne(
          {
            _id: newId(),
            vendorOrderId: shipment.id,
            orderId,
            vendorId: shipment.vendorId,
            number: invoiceNumber(prefix, composed.financialYear, sequence),
            sequence,
            sellerOfRecord: settings.values.sellerOfRecord,
            billTo: order.shippingAddress,
            placeOfSupply: order.shippingAddress.state,
            specimen: !INVOICES_ARE_LIVE,
            issuedAt,
            ...rest,
            lines: [...rest.lines],
            byRate: [...rest.byRate],
          },
          { session },
        );
      });
    } catch (error: unknown) {
      // Another request issued this invoice at the same moment: theirs stands.
      if (!isDuplicateKeyError(error)) throw error;
    }
  }
}

/** One seller's invoice, issuing it first if the order is paid and it is still missing. */
export async function getInvoiceForShipment(vendorOrderId: string): Promise<Invoice | null> {
  const db = await getDb();
  const find = async (): Promise<Invoice | null> => {
    const doc = await db.invoices.findOne({ vendorOrderId });
    return doc ? fromDoc<Invoice>(doc) : null;
  };
  const found = await find();
  if (found) return found;
  const shipment = await db.vendorOrders.findOne({ _id: vendorOrderId }, { projection: { orderId: 1 } });
  if (!shipment) return null;
  await issueInvoicesForOrder(shipment.orderId);
  return find();
}

/** All of an order's invoices, issuing any that are missing. */
export async function getInvoicesForOrder(orderId: string): Promise<Invoice[]> {
  await issueInvoicesForOrder(orderId);
  const db = await getDb();
  const docs = await db.invoices.find({ orderId }).sort({ number: 1 }).toArray();
  return docs.map((doc) => fromDoc<Invoice>(doc));
}

export interface InvoiceView {
  readonly invoice: Invoice;
  readonly orderNumber: string;
  readonly currency: string;
}

/**
 * A seller's invoice with the order details it is shown with. Null unless the
 * shipment belongs to `orderId` and the order is paid. Callers check who may see it.
 */
export async function getInvoiceView(orderId: string, vendorOrderId: string): Promise<InvoiceView | null> {
  const db = await getDb();
  const order = await db.orders.findOne({ _id: orderId, paymentStatus: "paid" }, { projection: { number: 1, currency: 1 } });
  if (!order) return null;
  const invoice = await getInvoiceForShipment(vendorOrderId);
  if (!invoice || invoice.orderId !== orderId) return null;
  return { invoice, orderNumber: order.number, currency: order.currency };
}
