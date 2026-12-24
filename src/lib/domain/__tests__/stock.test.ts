import { describe, expect, it } from "vitest";
import {
  CRATE_WEIGHT_KG,
  canPurchaseUnit,
  convertToKg,
  formatStockDisplay,
  getAvailableStockKg,
  isLowStock,
  roundKg,
  splitStockToCratesAndKg,
} from "../stock";

describe("stock domain logic", () => {
  it("converts kg and crate units with 1 peti = 10 kg rule", () => {
    expect(CRATE_WEIGHT_KG).toBe(10);
    expect(convertToKg("kg", 0.5)).toBe(0.5);
    expect(convertToKg("kg", 1.75)).toBe(1.75);
    expect(convertToKg("crate", 2)).toBe(20);
    expect(convertToKg("crate", 5)).toBe(50);
  });

  it("eliminates floating point drift when rounding kg values", () => {
    expect(roundKg(0.1 + 0.2)).toBe(0.3);
    expect(roundKg(10.5 - 0.25)).toBe(10.25);
    expect(roundKg(-0)).toBe(0);
  });

  it("rejects invalid kg (< 0.5 kg) and fractional crate quantities", () => {
    expect(() => convertToKg("kg", 0.4)).toThrow(/0\.5 kg/);
    expect(() => convertToKg("kg", 0)).toThrow();
    expect(() => convertToKg("crate", 1.5)).toThrow(/bilangan bulat/);
    expect(() => convertToKg("crate", 0)).toThrow();
  });

  it("calculates available stock subtracting reserved stock safely", () => {
    expect(getAvailableStockKg(50, 10)).toBe(40);
    expect(getAvailableStockKg(10, 15)).toBe(0);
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
});
