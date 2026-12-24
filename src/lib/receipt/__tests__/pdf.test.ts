import { describe, expect, it } from "vitest";
import type { Receipt, StoreSettings } from "@/types/domain";
import { buildReceiptPdf } from "../pdf";

const BASE_RECEIPT: Receipt = {
  id: "rec-001",
  receiptNumber: "INV-20261224-ABCD",
  orderId: "ord-001",
  customerId: "cust-001",
  accessToken: "abcdefghijklmnopqrstuvwx",
  channel: "online",
  customerName: "Siti Aminah",
  customerPhone: "6281234567890",
  itemsSnapshot: [
    {
      productId: "telur-ayam-negeri",
      name: "Telur Ayam Negeri",
      unitType: "crate",
      qty: 2,
      weightKg: 20,
      unitPrice: 278000,
      costPerKgAtSale: 24000,
      subtotal: 556000,
    },
  ],
  totalWeightKg: 20,
  deliveryFee: 10000,
  totalAmount: 566000,
  paymentMethod: "cod",
  paymentStatus: "paid",
  issuedBy: "Kasir Utama",
  sentToCustomer: true,
  createdAt: "2026-12-24T08:15:00.000Z",
};

const STORE_SETTINGS: StoreSettings = {
  id: "store_config",
  storeName: "Diamond Egg Suppliers",
  storeAddress: "Jl. Raya Pasar Telur No. 18",
  storeWhatsapp: "628111222333",
  defaultDeliveryFee: 10000,
  freeDeliveryMinKg: 30,
  allowManualDeliveryFee: true,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "Diamond Egg Suppliers",
  bootstrapped: true,
  updatedAt: "2026-12-24T00:00:00.000Z",
};

describe("receipt PDF builder", () => {
  it("generates a valid PDF binary with invoice details", () => {
    const pdf = buildReceiptPdf(BASE_RECEIPT, STORE_SETTINGS);
    const output = pdf.output("arraybuffer");
    const header = new TextDecoder().decode(output.slice(0, 5));

    expect(output.byteLength).toBeGreaterThan(1000);
    expect(header).toBe("%PDF-");
  });

  it("handles voided receipts and missing store settings safely", () => {
    const voidedReceipt: Receipt = {
      ...BASE_RECEIPT,
      receiptNumber: "INV-20261224-VOID",
      channel: "kios_pos",
      customerPhone: "",
      deliveryFee: 0,
      paymentMethod: "cash",
      paymentStatus: "voided",
    };

    const pdf = buildReceiptPdf(voidedReceipt, null);
    const output = pdf.output("arraybuffer");
    const header = new TextDecoder().decode(output.slice(0, 5));

    expect(output.byteLength).toBeGreaterThan(1000);
    expect(header).toBe("%PDF-");
  });

  it("wraps long store addresses and customer names without throwing", () => {
    const longReceipt: Receipt = {
      ...BASE_RECEIPT,
      customerName:
        "Toko Sembako & Warung Kelontong Sejahtera Abadi Jaya Makmur Sentosa",
    };
    const longSettings: StoreSettings = {
      ...STORE_SETTINGS,
      storeAddress:
        "Jl. Raya Pasar Induk Telur Ayam Negeri Blok B2 No. 189 RT 005 RW 012 Kelurahan Sumber Makmur Kecamatan Kota Baru",
    };

    const pdf = buildReceiptPdf(longReceipt, longSettings);
    const output = pdf.output("arraybuffer");
    const header = new TextDecoder().decode(output.slice(0, 5));

    expect(output.byteLength).toBeGreaterThan(1000);
    expect(header).toBe("%PDF-");
  });
});
