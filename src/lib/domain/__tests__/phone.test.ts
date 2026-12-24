import { describe, expect, it } from "vitest";
import {
  buildWhatsappUrl,
  isValidIndonesianPhone,
  normalizeIndonesianPhone,
} from "../phone";

describe("Indonesian phone normalization & WhatsApp URL", () => {
  it("normalizes common Indonesian mobile formats to 628...", () => {
    expect(normalizeIndonesianPhone("081234567890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+62 812-3456-7890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("6281234567890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("81234567890")).toBe("6281234567890");
  });

  it("validates and rejects invalid phone numbers", () => {
    expect(isValidIndonesianPhone("081234567890")).toBe(true);
    expect(isValidIndonesianPhone("08123")).toBe(false);
    expect(isValidIndonesianPhone("0215551234")).toBe(false);
    expect(isValidIndonesianPhone("abc")).toBe(false);
  });

  it("builds a properly encoded wa.me URL", () => {
    const url = buildWhatsappUrl("081234567890", "Halo, ini nota INV-001");
    expect(url).toBe(
      "https://wa.me/6281234567890?text=Halo%2C%20ini%20nota%20INV-001",
    );
  });
});
