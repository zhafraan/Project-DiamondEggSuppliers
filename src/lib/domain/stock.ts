import type { UnitType } from "@/types/domain";

export const CRATE_WEIGHT_KG = 10;
export const MIN_KG_PURCHASE = 1;

export function roundKg(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error("Nilai berat (kg) tidak valid.");
  }
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function parseDecimalInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) {
    return null;
  }
  if (!/^\d+([.,]\d+)?$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseWholeNumberInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned || !/^\d+$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  return Number.isSafeInteger(parsed) ? parsed : null;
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

export function convertRestockToKg(
  unitType: UnitType,
  quantity: number,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Jumlah stok masuk harus lebih dari 0.");
  }
  if (!Number.isFinite(crateWeightKg) || crateWeightKg <= 0) {
    throw new Error("Berat per peti harus lebih dari 0 kg.");
  }

  if (unitType === "kg") {
    const normalizedKg = roundKg(quantity);
    if (normalizedKg <= 0) {
      throw new Error("Jumlah stok masuk minimal 0,01 kg.");
    }
    return normalizedKg;
  }

  if (!Number.isInteger(quantity)) {
    throw new Error("Jumlah peti stok masuk harus bilangan bulat.");
  }

  return roundKg(quantity * crateWeightKg);
}

export function getAvailableStockKg(stockInKg: number): number {
  const safeStock = Number.isFinite(stockInKg) ? stockInKg : 0;
  return Math.max(0, roundKg(safeStock));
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

export function formatKgNumber(value: number): string {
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
  const safeAvailable = getAvailableStockKg(availableKg);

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
  const safeAvailable = getAvailableStockKg(availableKg);
  const safeThreshold =
    Number.isFinite(minStockThresholdKg) && minStockThresholdKg >= 0
      ? roundKg(minStockThresholdKg)
      : 0;
  return safeAvailable <= safeThreshold;
}

export interface CatalogCardAvailability {
  canBuyRetail: boolean;
  canBuyCrate: boolean;
  retailUnavailableLabel: string | null;
  crateUnavailableLabel: string | null;
}

export function getCatalogCardAvailability(
  product: { stockInKg: number; isAvailable: boolean } | null,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): CatalogCardAvailability {
  if (!product) {
    return {
      canBuyRetail: true,
      canBuyCrate: true,
      retailUnavailableLabel: null,
      crateUnavailableLabel: null,
    };
  }

  if (!product.isAvailable) {
    return {
      canBuyRetail: false,
      canBuyCrate: false,
      retailUnavailableLabel: "Sementara Tutup",
      crateUnavailableLabel: "Sementara Tutup",
    };
  }

  const safeStockKg = getAvailableStockKg(product.stockInKg);
  const safeCrateWeightKg =
    Number.isFinite(crateWeightKg) && crateWeightKg > 0
      ? crateWeightKg
      : CRATE_WEIGHT_KG;
  const canBuyRetail = safeStockKg >= MIN_KG_PURCHASE;
  const canBuyCrate = safeStockKg >= safeCrateWeightKg;

  return {
    canBuyRetail,
    canBuyCrate,
    retailUnavailableLabel: canBuyRetail ? null : "Stok Habis",
    crateUnavailableLabel: canBuyCrate
      ? null
      : canBuyRetail
        ? "Tersedia dalam satuan eceran"
        : "Stok Habis",
  };
}

export interface RestockComputation {
  addedKg: number;
  stockBeforeKg: number;
  stockAfterKg: number;
}

export function computeRestockResult(
  currentStockKg: number,
  unitType: UnitType,
  quantity: number,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): RestockComputation {
  const stockBeforeKg = getAvailableStockKg(currentStockKg);
  const addedKg = convertRestockToKg(unitType, quantity, crateWeightKg);
  const stockAfterKg = roundKg(stockBeforeKg + addedKg);

  return {
    addedKg,
    stockBeforeKg,
    stockAfterKg,
  };
}

export interface DamagedStockComputation {
  damagedKg: number;
  stockBeforeKg: number;
  stockAfterKg: number;
  lossAmount: number;
}

export function computeDamagedStockResult(
  currentStockKg: number,
  damagedKg: number,
  latestCostPerKg: number,
): DamagedStockComputation {
  const stockBeforeKg = getAvailableStockKg(currentStockKg);
  if (!Number.isFinite(damagedKg) || damagedKg <= 0) {
    throw new Error("Berat telur pecah atau susut harus lebih dari 0 kg.");
  }
  if (!Number.isFinite(latestCostPerKg) || latestCostPerKg < 0) {
    throw new Error("Harga modal terakhir tidak valid.");
  }

  const normalizedDamagedKg = roundKg(damagedKg);
  if (normalizedDamagedKg <= 0) {
    throw new Error("Berat telur pecah atau susut minimal 0,01 kg.");
  }

  if (normalizedDamagedKg > stockBeforeKg) {
    throw new Error(
      `Berat susut (${formatKgNumber(normalizedDamagedKg)} kg) melebihi stok tersedia (${formatKgNumber(stockBeforeKg)} kg).`,
    );
  }

  const stockAfterKg = roundKg(stockBeforeKg - normalizedDamagedKg);
  const lossAmount = Math.round(normalizedDamagedKg * latestCostPerKg);

  return {
    damagedKg: normalizedDamagedKg,
    stockBeforeKg,
    stockAfterKg,
    lossAmount,
  };
}

export interface StockAdjustmentComputation {
  stockBeforeKg: number;
  changeKg: number;
  stockAfterKg: number;
}

export function computeStockAdjustmentResult(
  currentStockKg: number,
  targetStockKg: number,
): StockAdjustmentComputation {
  if (!Number.isFinite(targetStockKg) || targetStockKg < 0) {
    throw new Error("Target stok penyesuaian tidak boleh kurang dari 0 kg.");
  }

  const stockBeforeKg = getAvailableStockKg(currentStockKg);
  const stockAfterKg = roundKg(targetStockKg);
  const changeKg = roundKg(stockAfterKg - stockBeforeKg);

  if (changeKg === 0) {
    throw new Error("Stok baru sama dengan stok saat ini. Tidak ada perubahan.");
  }

  return {
    stockBeforeKg,
    changeKg,
    stockAfterKg,
  };
}
