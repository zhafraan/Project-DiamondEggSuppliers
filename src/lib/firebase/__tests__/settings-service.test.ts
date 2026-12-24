import { describe, expect, it } from "vitest";
import {
  FALLBACK_STORE_SETTINGS,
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
});
