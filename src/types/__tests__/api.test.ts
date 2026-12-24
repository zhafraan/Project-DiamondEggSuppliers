import { describe, expect, it } from "vitest";
import {
  completeCustomerProfileSchema,
  damagedStockInputSchema,
  restockInputSchema,
  staffLoginSchema,
  stockAdjustmentInputSchema,
  updateProductPricingSchema,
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
});
