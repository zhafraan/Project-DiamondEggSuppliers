import { describe, expect, it } from "vitest";
import {
  FALLBACK_STORE_SETTINGS,
  buildStoreSettingsAuditSnapshots,
  parseStoreSettings,
} from "../settings-service";

describe("parseStoreSettings", () => {
  it("fails closed for allowManualDeliveryFee when omitted or false", () => {
    const missingFlag = parseStoreSettings("store_config", {
      storeName: "Diamond Egg Suppliers",
      defaultDeliveryFee: 10000,
    });
    expect(missingFlag.allowManualDeliveryFee).toBe(false);

    const falseFlag = parseStoreSettings("store_config", {
      allowManualDeliveryFee: false,
    });
    expect(falseFlag.allowManualDeliveryFee).toBe(false);

    const trueFlag = parseStoreSettings("store_config", {
      allowManualDeliveryFee: true,
    });
    expect(trueFlag.allowManualDeliveryFee).toBe(true);
  });

  it("sanitizes negative numbers, trims strings, and matches fail-closed fallback defaults", () => {
    const parsed = parseStoreSettings("store_config", {
      storeName: "  Diamond Egg  ",
      storeAddress: "  Jl. Pasar No. 5 ",
      storeWhatsapp: " 6281234567890 ",
      defaultDeliveryFee: -5000,
      freeDeliveryMinKg: Number.NaN,
      bankName: " BCA ",
      bankAccountNumber: " 1234567890 ",
      bankAccountHolder: " Diamond Egg ",
      qrisImageUrl: " https://example.com/qris.png ",
      bootstrapped: true,
    });

    expect(parsed.storeName).toBe("Diamond Egg");
    expect(parsed.storeAddress).toBe("Jl. Pasar No. 5");
    expect(parsed.storeWhatsapp).toBe("6281234567890");
    expect(parsed.defaultDeliveryFee).toBe(0);
    expect(parsed.freeDeliveryMinKg).toBe(0);
    expect(parsed.bankName).toBe("BCA");
    expect(parsed.bankAccountNumber).toBe("1234567890");
    expect(parsed.qrisImageUrl).toBe("https://example.com/qris.png");
    expect(parsed.bootstrapped).toBe(true);
    expect(FALLBACK_STORE_SETTINGS.allowManualDeliveryFee).toBe(false);
  });

  it("captures all sensitive payment and identity fields in audit snapshots per role scope", () => {
    const before = {
      ...FALLBACK_STORE_SETTINGS,
      storeAddress: "Jl. Lama No. 1",
      bankAccountHolder: "Pemilik Lama",
      qrisImageUrl: "/images/qris-lama.png",
    };
    const after = {
      ...before,
      storeAddress: "Jl. Baru No. 9",
      bankAccountHolder: "Diamond Egg Suppliers",
      qrisImageUrl: "https://cdn.example.com/qris-baru.png",
    };

    const adminAudit = buildStoreSettingsAuditSnapshots(before, after, "admin");
    expect(adminAudit.beforeData).toMatchObject({
      bankAccountHolder: "Pemilik Lama",
      qrisImageUrl: "/images/qris-lama.png",
    });
    expect(adminAudit.afterData).toMatchObject({
      bankAccountHolder: "Diamond Egg Suppliers",
      qrisImageUrl: "https://cdn.example.com/qris-baru.png",
    });
    expect("storeAddress" in adminAudit.afterData).toBe(false);
    expect("allowManualDeliveryFee" in adminAudit.afterData).toBe(false);

    const ownerAudit = buildStoreSettingsAuditSnapshots(before, after, "owner");
    expect(ownerAudit.beforeData.storeAddress).toBe("Jl. Lama No. 1");
    expect(ownerAudit.afterData.storeAddress).toBe("Jl. Baru No. 9");
    expect(ownerAudit.afterData.qrisImageUrl).toBe(
      "https://cdn.example.com/qris-baru.png",
    );
  });
});
