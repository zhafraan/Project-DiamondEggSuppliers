import { doc, getDoc, updateDoc } from "firebase/firestore";
import {
  demoGetReceiptById,
  demoMarkReceiptSentToCustomer,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { isStaffRole } from "@/lib/domain/roles";
import { roundKg } from "@/lib/domain/stock";
import {
  MAIN_PRODUCT_ID,
  type OrderChannel,
  type OrderItem,
  type PaymentMethod,
  type PaymentStatus,
  type Receipt,
  type UserRole,
} from "@/types/domain";
import { getFirebaseDb, toIsoDateString } from "./client";

function parseReceiptItem(raw: unknown): OrderItem {
  const item = (raw && typeof raw === "object"
    ? raw
    : {}) as Record<string, unknown>;
  return {
    productId:
      typeof item.productId === "string" ? item.productId : MAIN_PRODUCT_ID,
    name: typeof item.name === "string" ? item.name : "Telur Ayam Negeri",
    unitType: item.unitType === "crate" ? "crate" : "kg",
    qty: typeof item.qty === "number" ? item.qty : 0,
    weightKg: typeof item.weightKg === "number" ? roundKg(item.weightKg) : 0,
    unitPrice:
      typeof item.unitPrice === "number" ? Math.round(item.unitPrice) : 0,
    costPerKgAtSale:
      typeof item.costPerKgAtSale === "number"
        ? Math.round(item.costPerKgAtSale)
        : 0,
    subtotal: typeof item.subtotal === "number" ? Math.round(item.subtotal) : 0,
  };
}

export function parseReceipt(
  id: string,
  data: Record<string, unknown>,
): Receipt {
  const channel: OrderChannel =
    data.channel === "kios_pos" ? "kios_pos" : "online";
  const rawPayment = String(data.paymentMethod ?? "cash");
  const paymentMethod: PaymentMethod =
    rawPayment === "transfer" ||
    rawPayment === "qris_store" ||
    rawPayment === "cod"
      ? rawPayment
      : "cash";
  const rawStatus = String(data.paymentStatus ?? "pending");
  const paymentStatus: PaymentStatus =
    rawStatus === "paid" || rawStatus === "voided" ? rawStatus : "pending";
  const itemsRaw = Array.isArray(data.itemsSnapshot) ? data.itemsSnapshot : [];

  const receipt: Receipt = {
    id,
    receiptNumber:
      typeof data.receiptNumber === "string" ? data.receiptNumber : id,
    orderId: typeof data.orderId === "string" ? data.orderId : "",
    customerId: typeof data.customerId === "string" ? data.customerId : "",
    accessToken: typeof data.accessToken === "string" ? data.accessToken : "",
    channel,
    customerName:
      typeof data.customerName === "string"
        ? data.customerName
        : "Pelanggan Kios",
    customerPhone:
      typeof data.customerPhone === "string" ? data.customerPhone : "",
    itemsSnapshot: itemsRaw.map(parseReceiptItem),
    totalWeightKg:
      typeof data.totalWeightKg === "number" ? roundKg(data.totalWeightKg) : 0,
    deliveryFee:
      typeof data.deliveryFee === "number" ? Math.round(data.deliveryFee) : 0,
    totalAmount:
      typeof data.totalAmount === "number" ? Math.round(data.totalAmount) : 0,
    paymentMethod,
    paymentStatus,
    issuedBy: typeof data.issuedBy === "string" ? data.issuedBy : "Petugas",
    sentToCustomer: data.sentToCustomer === true,
    createdAt: toIsoDateString(data.createdAt),
  };

  if (typeof data.sentAt === "string" && data.sentAt) {
    receipt.sentAt = data.sentAt;
  }

  return receipt;
}

export async function getReceiptById(
  receiptId: string,
): Promise<Receipt | null> {
  if (isDemoSessionActive()) {
    return demoGetReceiptById(receiptId);
  }
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "receipts", receiptId));
  if (!snap.exists()) {
    return null;
  }
  return parseReceipt(snap.id, snap.data() as Record<string, unknown>);
}

export async function markReceiptSentToCustomer(
  receiptId: string,
  actorRole: UserRole | null | undefined,
): Promise<string | null> {
  if (isDemoSessionActive()) {
    return demoMarkReceiptSentToCustomer(receiptId, actorRole);
  }
  if (!isStaffRole(actorRole)) {
    return null;
  }
  const db = getFirebaseDb();
  const sentAt = new Date().toISOString();
  await updateDoc(doc(db, "receipts", receiptId), {
    sentToCustomer: true,
    sentAt,
  });
  return sentAt;
}
