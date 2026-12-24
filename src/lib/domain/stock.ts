import type { UnitType } from "@/types/domain";

export const CRATE_WEIGHT_KG = 10;
export const MIN_KG_PURCHASE = 0.5;

export function roundKg(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error("Nilai berat (kg) tidak valid.");
  }
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function convertToKg(
  unitType: UnitType,
  quantity: number,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Jumlah pembelian harus lebih dari 0.");
  }
  if (!Number.isFinite(crateWeightKg) || crateWeightKg <= 0) {
    throw new Error("Berat per peti harus lebih dari 0 kg.");
  }

  if (unitType === "kg") {
    const normalizedKg = roundKg(quantity);
    if (normalizedKg < MIN_KG_PURCHASE) {
      throw new Error(`Minimal pembelian eceran adalah ${MIN_KG_PURCHASE} kg.`);
    }
    return normalizedKg;
  }

  if (!Number.isInteger(quantity)) {
    throw new Error("Jumlah pembelian per peti harus bilangan bulat.");
  }

  return roundKg(quantity * crateWeightKg);
}

export function getAvailableStockKg(
  stockInKg: number,
  reservedStockKg: number = 0,
): number {
  const safeStock = Number.isFinite(stockInKg) ? stockInKg : 0;
  const safeReserved =
    Number.isFinite(reservedStockKg) && reservedStockKg > 0
      ? reservedStockKg
      : 0;
  return Math.max(0, roundKg(safeStock - safeReserved));
}

export interface CrateSplitResult {
  crates: number;
  remainderKg: number;
  totalKg: number;
}

export function splitStockToCratesAndKg(
  totalKg: number,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): CrateSplitResult {
  if (!Number.isFinite(crateWeightKg) || crateWeightKg <= 0) {
    throw new Error("Berat per peti harus lebih dari 0 kg.");
  }

  const safeTotal = Math.max(0, roundKg(Number.isFinite(totalKg) ? totalKg : 0));
  const scaledTotal = Math.round(safeTotal * 100);
  const scaledCrate = Math.round(crateWeightKg * 100);

  const crates = Math.floor(scaledTotal / scaledCrate);
  const remainderKg = roundKg((scaledTotal % scaledCrate) / 100);

  return {
    crates,
    remainderKg,
    totalKg: safeTotal,
  };
}

function formatKgNumber(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(roundKg(value));
}

export function formatStockDisplay(
  totalKg: number,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): string {
  const { crates, remainderKg, totalKg: safeTotal } = splitStockToCratesAndKg(
    totalKg,
    crateWeightKg,
  );

  if (safeTotal <= 0) {
    return "0 kg (Stok Habis)";
  }

  const totalLabel = `${formatKgNumber(safeTotal)} kg`;
  if (crates === 0) {
    return `${totalLabel} (eceran)`;
  }

  if (remainderKg === 0) {
    return `${totalLabel} (${crates} peti)`;
  }

  return `${totalLabel} (${crates} peti + ${formatKgNumber(remainderKg)} kg)`;
}

export interface PurchaseEligibility {
  ok: boolean;
  requiredKg: number;
  reason?: string;
}

export function canPurchaseUnit(
  availableKg: number,
  unitType: UnitType,
  quantity: number,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): PurchaseEligibility {
  const safeAvailable = getAvailableStockKg(availableKg, 0);

  let requiredKg = 0;
  try {
    requiredKg = convertToKg(unitType, quantity, crateWeightKg);
  } catch (error) {
    return {
      ok: false,
      requiredKg: 0,
      reason: error instanceof Error ? error.message : "Jumlah tidak valid.",
    };
  }

  if (safeAvailable <= 0) {
    return {
      ok: false,
      requiredKg,
      reason: "Stok telur saat ini sedang habis.",
    };
  }

  if (unitType === "crate" && safeAvailable < crateWeightKg) {
    return {
      ok: false,
      requiredKg,
      reason: `Stok tersisa kurang dari 1 peti (${crateWeightKg} kg). Silakan beli per kg.`,
    };
  }

  if (safeAvailable < requiredKg) {
    return {
      ok: false,
      requiredKg,
      reason: `Stok tidak mencukupi. Tersedia ${formatKgNumber(safeAvailable)} kg, dibutuhkan ${formatKgNumber(requiredKg)} kg.`,
    };
  }

  return {
    ok: true,
    requiredKg,
  };
}

export function isLowStock(
  availableKg: number,
  minStockThresholdKg: number,
): boolean {
  const safeAvailable = getAvailableStockKg(availableKg, 0);
  const safeThreshold =
    Number.isFinite(minStockThresholdKg) && minStockThresholdKg >= 0
      ? roundKg(minStockThresholdKg)
      : 0;
  return safeAvailable <= safeThreshold;
}
