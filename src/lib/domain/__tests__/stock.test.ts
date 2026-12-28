import { describe, expect, it } from "vitest";
import {
  CRATE_WEIGHT_KG,
  canPurchaseUnit,
  computeDamagedStockResult,
  computeRestockResult,
  computeStockAdjustmentResult,
  convertRestockToKg,
  convertToKg,
  formatStockDisplay,
  getAvailableStockKg,
  getCatalogCardAvailability,
  isLowStock,
  parseDecimalInput,
  parseWholeNumberInput,
  roundKg,
  splitStockToCratesAndKg,
} from "../stock";

describe("stock domain logic", () => {
  it("converts kg and crate units with 1 peti = 10 kg rule", () => {
    expect(CRATE_WEIGHT_KG).toBe(10);
    expect(convertToKg("kg", 1)).toBe(1);
    expect(convertToKg("kg", 1.75)).toBe(1.75);
    expect(convertToKg("crate", 2)).toBe(20);
    expect(convertToKg("crate", 5)).toBe(50);
  });

  it("eliminates floating point drift when rounding kg values", () => {
    expect(roundKg(0.1 + 0.2)).toBe(0.3);
    expect(roundKg(10.5 - 0.25)).toBe(10.25);
    expect(roundKg(-0)).toBe(0);
  });

  it("rejects invalid kg (< 1 kg) and fractional crate quantities for purchases", () => {
    expect(() => convertToKg("kg", 0.5)).toThrow(/1 kg/);
    expect(() => convertToKg("kg", 0.9)).toThrow(/1 kg/);
    expect(() => convertToKg("kg", 0)).toThrow();
    expect(() => convertToKg("crate", 1.5)).toThrow(/bilangan bulat/);
    expect(() => convertToKg("crate", 0)).toThrow();
  });

  it("clamps negative and non-finite stock safely", () => {
    expect(getAvailableStockKg(50)).toBe(50);
    expect(getAvailableStockKg(-5)).toBe(0);
    expect(getAvailableStockKg(Number.NaN)).toBe(0);
    expect(getAvailableStockKg(25.5)).toBe(25.5);
  });

  it("splits total kg into crates and remainder kg without float error", () => {
    expect(splitStockToCratesAndKg(125.5)).toEqual({
      crates: 12,
      remainderKg: 5.5,
      totalKg: 125.5,
    });
    expect(splitStockToCratesAndKg(20)).toEqual({
      crates: 2,
      remainderKg: 0,
      totalKg: 20,
    });
    expect(splitStockToCratesAndKg(0)).toEqual({
      crates: 0,
      remainderKg: 0,
      totalKg: 0,
    });
  });

  it("formats Indonesian stock display accurately", () => {
    expect(formatStockDisplay(0)).toBe("0 kg (Stok Habis)");
    expect(formatStockDisplay(20)).toBe("20 kg (2 peti)");
    expect(formatStockDisplay(125.5)).toBe("125,5 kg (12 peti + 5,5 kg)");
    expect(formatStockDisplay(4.5)).toBe("4,5 kg (eceran)");
  });

  it("validates purchase eligibility for kg vs crate", () => {
    expect(canPurchaseUnit(8.5, "crate", 1)).toMatchObject({
      ok: false,
      requiredKg: 10,
    });
    expect(canPurchaseUnit(8.5, "kg", 2.5)).toEqual({
      ok: true,
      requiredKg: 2.5,
    });
    expect(canPurchaseUnit(0, "kg", 1)).toMatchObject({
      ok: false,
    });
  });

  it("detects low stock threshold accurately", () => {
    expect(isLowStock(20, 20)).toBe(true);
    expect(isLowStock(19.5, 20)).toBe(true);
    expect(isLowStock(20.5, 20)).toBe(false);
  });

  it("computes restock additions for kg and crate accurately", () => {
    expect(convertRestockToKg("kg", 0.25)).toBe(0.25);
    expect(convertRestockToKg("crate", 3)).toBe(30);
    expect(() => convertRestockToKg("crate", 1.5)).toThrow(/bilangan bulat/);
    expect(() => convertRestockToKg("kg", 0)).toThrow();

    expect(computeRestockResult(25.5, "crate", 4)).toEqual({
      addedKg: 40,
      stockBeforeKg: 25.5,
      stockAfterKg: 65.5,
    });
    expect(computeRestockResult(10.1, "kg", 0.2)).toEqual({
      addedKg: 0.2,
      stockBeforeKg: 10.1,
      stockAfterKg: 10.3,
    });
  });

  it("computes damaged egg shrinkage loss and prevents negative stock", () => {
    expect(computeDamagedStockResult(50, 1.5, 24000)).toEqual({
      damagedKg: 1.5,
      stockBeforeKg: 50,
      stockAfterKg: 48.5,
      lossAmount: 36000,
    });

    expect(() => computeDamagedStockResult(2, 2.5, 24000)).toThrow(
      /melebihi stok tersedia/,
    );
    expect(() => computeDamagedStockResult(10, 0, 24000)).toThrow();
    expect(() => computeDamagedStockResult(10, 1, -100)).toThrow();
  });

  it("computes manual stock adjustment for opname and rejects no-op or negative target", () => {
    expect(computeStockAdjustmentResult(40, 38.5)).toEqual({
      stockBeforeKg: 40,
      changeKg: -1.5,
      stockAfterKg: 38.5,
    });
    expect(computeStockAdjustmentResult(40, 45)).toEqual({
      stockBeforeKg: 40,
      changeKg: 5,
      stockAfterKg: 45,
    });
    expect(() => computeStockAdjustmentResult(40, 40)).toThrow(/Tidak ada perubahan/);
    expect(() => computeStockAdjustmentResult(40, -1)).toThrow(/kurang dari 0/);
  });

  it("parses Indonesian decimal comma and whole number inputs strictly without coercing empty to 0", () => {
    expect(parseDecimalInput("0,5")).toBe(0.5);
    expect(parseDecimalInput("12.75")).toBe(12.75);
    expect(parseDecimalInput("0")).toBe(0);
    expect(parseDecimalInput(" 2,5 ")).toBe(2.5);
    expect(parseDecimalInput("")).toBeNull();
    expect(parseDecimalInput("   ")).toBeNull();
    expect(parseDecimalInput("-1")).toBeNull();
    expect(parseDecimalInput("1,2,3")).toBeNull();
    expect(parseDecimalInput("abc")).toBeNull();

    expect(parseWholeNumberInput("0")).toBe(0);
    expect(parseWholeNumberInput("28000")).toBe(28000);
    expect(parseWholeNumberInput(" 5 ")).toBe(5);
    expect(parseWholeNumberInput("")).toBeNull();
    expect(parseWholeNumberInput("1.5")).toBeNull();
    expect(parseWholeNumberInput("1,5")).toBeNull();
    expect(parseWholeNumberInput("-100")).toBeNull();
  });

  it("derives catalog card availability accurately across unloaded, closed, out-of-stock, retail-only, and full-stock states", () => {
    expect(getCatalogCardAvailability(null)).toEqual({
      canBuyRetail: true,
      canBuyCrate: true,
      retailUnavailableLabel: null,
      crateUnavailableLabel: null,
    });

    expect(
      getCatalogCardAvailability({ stockInKg: 50, isAvailable: false }),
    ).toEqual({
      canBuyRetail: false,
      canBuyCrate: false,
      retailUnavailableLabel: "Sementara Tutup",
      crateUnavailableLabel: "Sementara Tutup",
    });

    expect(
      getCatalogCardAvailability({ stockInKg: 0, isAvailable: true }),
    ).toEqual({
      canBuyRetail: false,
      canBuyCrate: false,
      retailUnavailableLabel: "Stok Habis",
      crateUnavailableLabel: "Stok Habis",
    });

    expect(
      getCatalogCardAvailability({ stockInKg: 0.5, isAvailable: true }),
    ).toEqual({
      canBuyRetail: false,
      canBuyCrate: false,
      retailUnavailableLabel: "Stok Habis",
      crateUnavailableLabel: "Stok Habis",
    });

    expect(
      getCatalogCardAvailability({ stockInKg: 5, isAvailable: true }),
    ).toEqual({
      canBuyRetail: true,
      canBuyCrate: false,
      retailUnavailableLabel: null,
      crateUnavailableLabel: "Tersedia dalam satuan eceran",
    });

    expect(
      getCatalogCardAvailability({ stockInKg: 10, isAvailable: true }),
    ).toEqual({
      canBuyRetail: true,
      canBuyCrate: true,
      retailUnavailableLabel: null,
      crateUnavailableLabel: null,
    });

    expect(
      getCatalogCardAvailability({ stockInKg: 12, isAvailable: true }, 15),
    ).toEqual({
      canBuyRetail: true,
      canBuyCrate: false,
      retailUnavailableLabel: null,
      crateUnavailableLabel: "Tersedia dalam satuan eceran",
    });
  });
});
