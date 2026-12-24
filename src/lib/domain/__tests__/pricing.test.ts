import { describe, expect, it } from "vitest";
import {
  calculateDamageLoss,
  calculateDeliveryFee,
  calculateItemSubtotal,
  calculateNetProfitAfterDamage,
  formatRupiah,
} from "../pricing";

describe("pricing, delivery, HPP, and shrinkage logic", () => {
  it("calculates separate pricing for kg and wholesale crate purchases with HPP", () => {
    const retail = calculateItemSubtotal({
      unitType: "kg",
      quantity: 2.5,
      pricePerKg: 28000,
      pricePerCrate: 270000,
      costPerKg: 24000,
    });

    expect(retail).toEqual({
      weightKg: 2.5,
      unitPrice: 28000,
      subtotal: 70000,
      cogs: 60000,
      grossProfit: 10000,
    });

    const wholesale = calculateItemSubtotal({
      unitType: "crate",
      quantity: 2,
      pricePerKg: 28000,
      pricePerCrate: 270000,
      costPerKg: 24000,
    });

    expect(wholesale).toEqual({
      weightKg: 20,
      unitPrice: 270000,
      subtotal: 540000,
      cogs: 480000,
      grossProfit: 60000,
    });

    // Ensure fractional kg beyond 2 decimals uses rounded weightKg for subtotal too
    const roundedDecimal = calculateItemSubtotal({
      unitType: "kg",
      quantity: 1.256,
      pricePerKg: 28000,
      pricePerCrate: 270000,
      costPerKg: 24000,
    });

    expect(roundedDecimal).toEqual({
      weightKg: 1.26,
      unitPrice: 28000,
      subtotal: 35280,
      cogs: 30240,
      grossProfit: 5040,
    });
  });

  it("applies flexible delivery fee rules (pickup, flat, free threshold, manual override)", () => {
    expect(
      calculateDeliveryFee({
        deliveryMethod: "pickup",
        totalWeightKg: 5,
        defaultDeliveryFee: 10000,
        freeDeliveryMinKg: 30,
      }),
    ).toBe(0);

    expect(
      calculateDeliveryFee({
        deliveryMethod: "delivery",
        totalWeightKg: 10,
        defaultDeliveryFee: 10000,
        freeDeliveryMinKg: 30,
      }),
    ).toBe(10000);

    expect(
      calculateDeliveryFee({
        deliveryMethod: "delivery",
        totalWeightKg: 30,
        defaultDeliveryFee: 10000,
        freeDeliveryMinKg: 30,
      }),
    ).toBe(0);

    expect(
      calculateDeliveryFee({
        deliveryMethod: "delivery",
        totalWeightKg: 30,
        defaultDeliveryFee: 10000,
        freeDeliveryMinKg: 30,
        manualOverrideFee: 15000,
      }),
    ).toBe(15000);
  });

  it("calculates broken egg shrinkage loss and net profit after damage", () => {
    const damageLoss = calculateDamageLoss(1.5, 24000);
    expect(damageLoss).toBe(36000);
    expect(calculateNetProfitAfterDamage(70000, damageLoss)).toBe(34000);
    expect(calculateNetProfitAfterDamage(20000, damageLoss)).toBe(-16000);
  });

  it("formats IDR amounts cleanly", () => {
    expect(formatRupiah(28000)).toBe("Rp 28.000");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(-16000)).toBe("-Rp 16.000");
  });
});
