import { describe, expect, it } from "vitest";
import {
  adjustDeliveryFeeSchema,
  completeCustomerProfileSchema,
  damagedStockInputSchema,
  isSafeQrisImageUrl,
  onlineOrderSchema,
  posCheckoutSchema,
  restockInputSchema,
  staffLoginSchema,
  stockAdjustmentInputSchema,
  updateProductPricingSchema,
  updateStoreSettingsAdminSchema,
  updateStoreSettingsOwnerSchema,
  voidOrderSchema,
} from "../api";

describe("Tahap 2 Zod schemas", () => {
  it("validates customer profile completion", () => {
    expect(
      completeCustomerProfileSchema.safeParse({
        name: "Budi Santoso",
        phone: "081234567890",
      }).success,
    ).toBe(true);

    expect(
      completeCustomerProfileSchema.safeParse({
        name: "B",
        phone: "0215551234",
      }).success,
    ).toBe(false);
  });

  it("validates staff login inputs", () => {
    expect(
      staffLoginSchema.safeParse({
        email: "owner@diamondegg.id",
        password: "password123",
      }).success,
    ).toBe(true);

    expect(
      staffLoginSchema.safeParse({
        email: "invalid-email",
        password: "123",
      }).success,
    ).toBe(false);
  });

  it("validates restock crate integer rule and kg decimal rule", () => {
    expect(
      restockInputSchema.safeParse({
        unitType: "crate",
        quantity: 5,
        costPerKg: 24000,
      }).success,
    ).toBe(true);

    expect(
      restockInputSchema.safeParse({
        unitType: "crate",
        quantity: 1.5,
        costPerKg: 24000,
      }).success,
    ).toBe(false);

    expect(
      restockInputSchema.safeParse({
        unitType: "kg",
        quantity: 12.5,
        costPerKg: 24500,
        note: "Supplier kandang pagi",
      }).success,
    ).toBe(true);
  });

  it("validates damaged stock, manual adjustment, and pricing update inputs", () => {
    expect(
      damagedStockInputSchema.safeParse({
        damagedKg: 1.25,
        note: "Pecah saat bongkar",
      }).success,
    ).toBe(true);

    expect(
      damagedStockInputSchema.safeParse({
        damagedKg: 0,
        note: "Ok",
      }).success,
    ).toBe(false);

    expect(
      stockAdjustmentInputSchema.safeParse({
        targetStockKg: 80,
        reason: "Opname fisik akhir shift",
      }).success,
    ).toBe(true);

    expect(
      updateProductPricingSchema.safeParse({
        pricePerKg: 28500,
        pricePerCrate: 278000,
        minStockThresholdKg: 20,
        isAvailable: true,
        reason: "Penyesuaian harga kandang harian",
      }).success,
    ).toBe(true);
  });

  it("validates POS checkout, online order, delivery fee adjustment, and void schemas", () => {
    expect(
      posCheckoutSchema.safeParse({
        unitType: "kg",
        quantity: 0.5,
        paymentMethod: "cash",
        cashReceived: 20000,
      }).success,
    ).toBe(true);

    expect(
      posCheckoutSchema.safeParse({
        unitType: "kg",
        quantity: 0.25,
        paymentMethod: "cash",
      }).success,
    ).toBe(false);

    expect(
      posCheckoutSchema.safeParse({
        unitType: "crate",
        quantity: 1.5,
        paymentMethod: "transfer",
      }).success,
    ).toBe(false);

    expect(
      onlineOrderSchema.safeParse({
        unitType: "crate",
        quantity: 2,
        deliveryMethod: "delivery",
        paymentMethod: "cod",
        customerName: "Siti Aminah",
        customerPhone: "081234567890",
        address: "Jl. Melati No. 12 RT 02 RW 04",
        landmark: "Sebelah Apotek",
      }).success,
    ).toBe(true);

    expect(
      onlineOrderSchema.safeParse({
        unitType: "kg",
        quantity: 2,
        deliveryMethod: "delivery",
        paymentMethod: "transfer",
        customerName: "Siti Aminah",
        customerPhone: "081234567890",
        address: "Jl.",
      }).success,
    ).toBe(false);

    expect(
      onlineOrderSchema.safeParse({
        unitType: "kg",
        quantity: 1,
        deliveryMethod: "pickup",
        paymentMethod: "qris_store",
        customerName: "Andi",
        customerPhone: "081234567890",
      }).success,
    ).toBe(true);

    expect(
      adjustDeliveryFeeSchema.safeParse({
        deliveryFee: 15000,
        reason: "Jarak antar luar kecamatan",
      }).success,
    ).toBe(true);

    expect(
      voidOrderSchema.safeParse({
        reason: "Pembeli membatalkan sebelum barang dikirim",
      }).success,
    ).toBe(true);

    expect(voidOrderSchema.safeParse({ reason: "batal" }).success).toBe(true);
    expect(voidOrderSchema.safeParse({ reason: "no" }).success).toBe(false);
  });

  it("validates store settings schemas for Owner & Admin and blocks unsafe QRIS URLs", () => {
    expect(isSafeQrisImageUrl("")).toBe(true);
    expect(isSafeQrisImageUrl("/images/qris-toko.png")).toBe(true);
    expect(isSafeQrisImageUrl("https://cdn.example.com/qris.png")).toBe(true);
    expect(isSafeQrisImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeQrisImageUrl("data:image/svg+xml,<svg/>")).toBe(false);
    expect(isSafeQrisImageUrl("//evil.example/qris.png")).toBe(false);
    expect(isSafeQrisImageUrl("http://insecure.example/qris.png")).toBe(false);

    expect(
      updateStoreSettingsOwnerSchema.safeParse({
        storeName: "Diamond Egg Suppliers",
        storeAddress: "Jl. Pasar Induk No. 1",
        storeWhatsapp: "081234567890",
        allowManualDeliveryFee: true,
        defaultDeliveryFee: 10000,
        freeDeliveryMinKg: 20,
        bankName: "BCA",
        bankAccountNumber: "1234-5678-90",
        bankAccountHolder: "Diamond Egg Suppliers",
        qrisImageUrl: "/images/qris-toko.png",
        reason: "Konfigurasi awal toko",
      }).success,
    ).toBe(true);

    expect(
      updateStoreSettingsAdminSchema.safeParse({
        defaultDeliveryFee: 12000,
        freeDeliveryMinKg: 30,
        bankName: "BRI",
        bankAccountNumber: "0099112233",
        bankAccountHolder: "Diamond Egg",
        qrisImageUrl: "https://example.com/qris.jpg",
        reason: "Pembaruan ongkir dan rekening",
      }).success,
    ).toBe(true);

    expect(
      updateStoreSettingsAdminSchema.safeParse({
        defaultDeliveryFee: -100,
        freeDeliveryMinKg: 20,
        bankName: "BCA",
        bankAccountNumber: "abc123",
        bankAccountHolder: "Diamond Egg",
        qrisImageUrl: "javascript:alert(1)",
        reason: "ok",
      }).success,
    ).toBe(false);
  });
});
