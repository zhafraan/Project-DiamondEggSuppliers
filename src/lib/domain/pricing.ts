import type { DeliveryMethod, UnitType } from "@/types/domain";
import { CRATE_WEIGHT_KG, convertToKg, roundKg } from "./stock";

export interface ItemSubtotalInput {
  unitType: UnitType;
  quantity: number;
  pricePerKg: number;
  pricePerCrate: number;
  crateWeightKg?: number;
  costPerKg?: number;
}

export interface ItemSubtotalResult {
  weightKg: number;
  unitPrice: number;
  subtotal: number;
  cogs: number;
  grossProfit: number;
}

export function calculateItemSubtotal({
  unitType,
  quantity,
  pricePerKg,
  pricePerCrate,
  crateWeightKg = CRATE_WEIGHT_KG,
  costPerKg = 0,
}: ItemSubtotalInput): ItemSubtotalResult {
  if (!Number.isFinite(pricePerKg) || pricePerKg < 0) {
    throw new Error("Harga per kg tidak valid.");
  }
  if (!Number.isFinite(pricePerCrate) || pricePerCrate < 0) {
    throw new Error("Harga per peti tidak valid.");
  }
  if (!Number.isFinite(costPerKg) || costPerKg < 0) {
    throw new Error("Harga modal per kg tidak valid.");
  }

  const weightKg = convertToKg(unitType, quantity, crateWeightKg);
  const unitPrice =
    unitType === "crate" ? Math.round(pricePerCrate) : Math.round(pricePerKg);
  const effectiveQuantity = unitType === "kg" ? weightKg : quantity;
  const subtotal = Math.round(effectiveQuantity * unitPrice);
  const cogs = Math.round(weightKg * costPerKg);
  const grossProfit = subtotal - cogs;

  return {
    weightKg,
    unitPrice,
    subtotal,
    cogs,
    grossProfit,
  };
}

export interface DeliveryFeeInput {
  deliveryMethod: DeliveryMethod;
  totalWeightKg: number;
  defaultDeliveryFee: number;
  freeDeliveryMinKg: number;
  manualOverrideFee?: number | null;
}

export function calculateDeliveryFee({
  deliveryMethod,
  totalWeightKg,
  defaultDeliveryFee,
  freeDeliveryMinKg,
  manualOverrideFee,
}: DeliveryFeeInput): number {
  if (deliveryMethod !== "delivery") {
    return 0;
  }

  if (manualOverrideFee !== undefined && manualOverrideFee !== null) {
    if (!Number.isFinite(manualOverrideFee) || manualOverrideFee < 0) {
      throw new Error("Ongkos kirim manual tidak valid.");
    }
    return Math.round(manualOverrideFee);
  }

  if (
    Number.isFinite(freeDeliveryMinKg) &&
    freeDeliveryMinKg > 0 &&
    totalWeightKg >= freeDeliveryMinKg
  ) {
    return 0;
  }

  const safeDefault =
    Number.isFinite(defaultDeliveryFee) && defaultDeliveryFee > 0
      ? defaultDeliveryFee
      : 0;
  return Math.round(safeDefault);
}

export function calculateDamageLoss(
  damagedKg: number,
  latestCostPerKg: number,
): number {
  if (!Number.isFinite(damagedKg) || damagedKg <= 0) {
    throw new Error("Berat telur pecah/susut harus lebih dari 0 kg.");
  }
  if (!Number.isFinite(latestCostPerKg) || latestCostPerKg < 0) {
    throw new Error("Harga modal terakhir tidak valid.");
  }

  return Math.round(roundKg(damagedKg) * latestCostPerKg);
}

export function calculateNetProfitAfterDamage(
  grossProfit: number,
  totalDamageLoss: number,
): number {
  if (!Number.isFinite(grossProfit) || !Number.isFinite(totalDamageLoss)) {
    throw new Error("Nilai laba atau kerugian susut tidak valid.");
  }
  return Math.round(grossProfit - totalDamageLoss);
}

export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formattedAbs = new Intl.NumberFormat("id-ID").format(
    Math.abs(safeAmount),
  );
  return safeAmount < 0 ? `-Rp ${formattedAbs}` : `Rp ${formattedAbs}`;
}
