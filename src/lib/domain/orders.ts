import type {
  DeliveryMethod,
  Order,
  OrderChannel,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Receipt,
  UnitType,
  UserRole,
} from "@/types/domain";
import { getPeriodKeys } from "./date";
import { formatRupiah } from "./pricing";
import { isAdminOrOwnerRole } from "./roles";
import { CRATE_WEIGHT_KG, formatKgNumber, roundKg } from "./stock";

export const POS_KG_PRESETS = [1, 2, 3, 5] as const;
export const POS_CRATE_PRESETS = [1, 2, 5] as const;
export const POS_CASH_PRESETS = [50000, 100000, 200000] as const;

function randomUpperCode(length: number): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let output = "";
  for (let i = 0; i < length; i += 1) {
    output += alphabet[(bytes[i] ?? 0) % alphabet.length];
  }
  return output;
}

export function generateOrderNumber(
  date: Date = new Date(),
  suffix?: string,
): string {
  const { dailyKey } = getPeriodKeys(date);
  const compactDate = dailyKey.replace(/-/g, "");
  const code = suffix?.trim().toUpperCase() || randomUpperCode(4);
  return `ORD-${compactDate}-${code}`;
}

export function generateReceiptNumber(
  date: Date = new Date(),
  suffix?: string,
): string {
  const { dailyKey } = getPeriodKeys(date);
  const compactDate = dailyKey.replace(/-/g, "");
  const code = suffix?.trim().toUpperCase() || randomUpperCode(4);
  return `INV-${compactDate}-${code}`;
}

export function generateReceiptAccessToken(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = "";
  for (let i = 0; i < bytes.length; i += 1) {
    token += alphabet[(bytes[i] ?? 0) % alphabet.length];
  }
  return token;
}

export interface CashChangeResult {
  isSufficient: boolean;
  change: number;
  shortage: number;
}

export function calculateCashChange(
  totalAmount: number,
  cashReceived: number,
): CashChangeResult {
  if (!Number.isFinite(totalAmount) || totalAmount < 0) {
    throw new Error("Total pembayaran tidak valid.");
  }
  if (!Number.isFinite(cashReceived) || cashReceived < 0) {
    throw new Error("Nominal uang diterima tidak valid.");
  }

  const roundedTotal = Math.round(totalAmount);
  const roundedCash = Math.round(cashReceived);
  const diff = roundedCash - roundedTotal;

  if (diff < 0) {
    return {
      isSufficient: false,
      change: 0,
      shortage: Math.abs(diff),
    };
  }

  return {
    isSufficient: true,
    change: diff,
    shortage: 0,
  };
}

export interface SalesSummaryOrderDelta {
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  netProfitAfterDamage: number;
  totalOrders: number;
  totalKgSold: number;
  kiosRevenue: number;
  onlineRevenue: number;
  paymentMethod: PaymentMethod;
  paymentAmountDelta: number;
}

export function buildSalesSummaryDelta(
  order: Pick<
    Order,
    "channel" | "totalAmount" | "totalCogs" | "totalWeightKg" | "paymentMethod"
  >,
  direction: 1 | -1,
): SalesSummaryOrderDelta {
  const revenue = Math.round(order.totalAmount) * direction;
  const cogs = Math.round(order.totalCogs) * direction;
  const grossProfit = revenue - cogs;
  const weightKg = roundKg(order.totalWeightKg) * direction;

  return {
    totalRevenue: revenue,
    totalCogs: cogs,
    grossProfit,
    netProfitAfterDamage: grossProfit,
    totalOrders: direction,
    totalKgSold: weightKg,
    kiosRevenue: order.channel === "kios_pos" ? revenue : 0,
    onlineRevenue: order.channel === "online" ? revenue : 0,
    paymentMethod: order.paymentMethod,
    paymentAmountDelta: revenue,
  };
}

export function getOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case "confirmed":
      return "Menunggu Konfirmasi";
    case "processing":
      return "Diproses";
    case "ready":
      return "Siap Diambil";
    case "out_for_delivery":
      return "Sedang Diantar";
    case "completed":
      return "Selesai";
    case "cancelled":
      return "Dibatalkan";
  }
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case "pending":
      return "Belum Lunas";
    case "paid":
      return "Lunas";
    case "voided":
      return "Dibatalkan";
  }
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case "cash":
      return "Tunai";
    case "transfer":
      return "Transfer Bank";
    case "qris_store":
      return "QRIS Toko";
    case "cod":
      return "COD (Bayar di Tempat)";
  }
}

export function getDeliveryMethodLabel(method: DeliveryMethod): string {
  switch (method) {
    case "walk_in":
      return "Beli Langsung di Kios";
    case "pickup":
      return "Ambil di Kios";
    case "delivery":
      return "Antar ke Alamat";
  }
}

export function getOrderChannelLabel(channel: OrderChannel): string {
  return channel === "kios_pos" ? "Kasir Kios" : "Pesanan Online";
}

export function getAllowedNextStatuses(
  order: Pick<Order, "deliveryMethod" | "orderStatus" | "paymentStatus">,
): OrderStatus[] {
  if (
    order.orderStatus === "completed" ||
    order.orderStatus === "cancelled" ||
    order.paymentStatus === "voided"
  ) {
    return [];
  }

  if (order.deliveryMethod === "delivery") {
    switch (order.orderStatus) {
      case "confirmed":
        return ["processing", "out_for_delivery", "completed"];
      case "processing":
        return ["out_for_delivery", "completed"];
      case "out_for_delivery":
        return ["completed"];
      case "ready":
        return ["out_for_delivery", "completed"];
    }
  }

  if (order.deliveryMethod === "pickup") {
    switch (order.orderStatus) {
      case "confirmed":
        return ["processing", "ready", "completed"];
      case "processing":
        return ["ready", "completed"];
      case "ready":
        return ["completed"];
      case "out_for_delivery":
        return ["completed"];
    }
  }

  return ["completed"];
}

export function canVoidOrder(
  role: UserRole | null | undefined,
  order: Pick<Order, "orderStatus" | "paymentStatus">,
): boolean {
  if (!isAdminOrOwnerRole(role)) {
    return false;
  }
  return order.orderStatus !== "cancelled" && order.paymentStatus !== "voided";
}

export function canAdjustDeliveryFee(
  role: UserRole | null | undefined,
  order: Pick<
    Order,
    "channel" | "deliveryMethod" | "paymentStatus" | "orderStatus"
  >,
  allowManualDeliveryFee: boolean,
): boolean {
  if (order.channel !== "online" || order.deliveryMethod !== "delivery") {
    return false;
  }
  if (order.paymentStatus !== "pending") {
    return false;
  }
  if (
    order.orderStatus !== "confirmed" &&
    order.orderStatus !== "processing" &&
    order.orderStatus !== "ready"
  ) {
    return false;
  }
  if (isAdminOrOwnerRole(role)) {
    return true;
  }
  return role === "karyawan" && allowManualDeliveryFee;
}

export function buildGoogleMapsSearchUrl(
  address: string,
  landmark?: string,
): string {
  const parts = [address.trim(), landmark?.trim()].filter(Boolean);
  const query = parts.join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export interface QuickWhatsappOrderMessageInput {
  storeName: string;
  productName: string;
  unitType: UnitType;
  quantity: number;
  weightKg: number;
  estimatedSubtotal: number;
  deliveryMethod: "pickup" | "delivery";
  crateWeightKg?: number;
}

export function buildQuickOrderWhatsappMessage(
  input: QuickWhatsappOrderMessageInput,
): string {
  const unitLabel =
    input.unitType === "crate"
      ? `${input.quantity} peti (${formatKgNumber(input.weightKg)} kg, 1 peti = ${input.crateWeightKg ?? CRATE_WEIGHT_KG} kg)`
      : `${formatKgNumber(input.quantity)} kg`;
  const fulfillmentLabel =
    input.deliveryMethod === "delivery"
      ? "Antar ke alamat"
      : "Ambil di kios";

  return [
    `Halo ${input.storeName || "Diamond Egg Suppliers"}, saya ingin pesan telur:`,
    `- Produk: ${input.productName}`,
    `- Jumlah: ${unitLabel}`,
    `- Estimasi Harga Produk: ${formatRupiah(input.estimatedSubtotal)}`,
    `- Pengambilan: ${fulfillmentLabel}`,
    input.deliveryMethod === "delivery"
      ? "- Alamat Antar: (mohon isi alamat lengkap dan patokan)"
      : "- Rencana Ambil: (mohon isi perkiraan waktu pengambilan)",
    "Terima kasih.",
  ].join("\n");
}

export function buildTransferProofWhatsappMessage(
  order: Pick<
    Order,
    "orderNumber" | "customerName" | "totalAmount" | "paymentMethod" | "totalWeightKg"
  >,
  storeName: string,
): string {
  return [
    `Halo ${storeName || "Diamond Egg Suppliers"}, saya ingin mengirim bukti pembayaran:`,
    `- Nomor Pesanan: ${order.orderNumber}`,
    `- Nama: ${order.customerName}`,
    `- Total Berat: ${formatKgNumber(order.totalWeightKg)} kg`,
    `- Metode: ${getPaymentMethodLabel(order.paymentMethod)}`,
    `- Total Bayar: ${formatRupiah(order.totalAmount)}`,
    "(Lampirkan foto bukti transfer/QRIS di sini)",
  ].join("\n");
}

export function buildReceiptWhatsappMessage(
  receipt: Pick<
    Receipt,
    | "receiptNumber"
    | "customerName"
    | "itemsSnapshot"
    | "deliveryFee"
    | "totalAmount"
    | "paymentMethod"
    | "paymentStatus"
  >,
  receiptUrl: string,
  storeName: string,
): string {
  const itemLines = receipt.itemsSnapshot.map((item) => {
    const qtyText =
      item.unitType === "crate"
        ? `${item.qty} peti (${formatKgNumber(item.weightKg)} kg)`
        : `${formatKgNumber(item.qty)} kg`;
    return `- ${item.name} (${qtyText}): ${formatRupiah(item.subtotal)}`;
  });

  const lines = [
    `Nota Digital ${storeName || "Diamond Egg Suppliers"}`,
    `Nomor Nota: ${receipt.receiptNumber}`,
    `Pelanggan: ${receipt.customerName || "Pelanggan Kios"}`,
    ...itemLines,
  ];

  if (receipt.deliveryFee > 0) {
    lines.push(`- Ongkos Kirim: ${formatRupiah(receipt.deliveryFee)}`);
  }

  lines.push(
    `Total: ${formatRupiah(receipt.totalAmount)}`,
    `Pembayaran: ${getPaymentMethodLabel(receipt.paymentMethod)} (${getPaymentStatusLabel(receipt.paymentStatus)})`,
    `Lihat dan Unduh Nota Digital: ${receiptUrl}`,
  );

  return lines.join("\n");
}
