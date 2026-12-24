import { describe, expect, it } from "vitest";
import {
  buildGoogleMapsSearchUrl,
  buildQuickOrderWhatsappMessage,
  buildReceiptWhatsappMessage,
  buildSalesSummaryDelta,
  buildTransferProofWhatsappMessage,
  calculateCashChange,
  canAdjustDeliveryFee,
  canVoidOrder,
  generateOrderNumber,
  generateReceiptAccessToken,
  generateReceiptNumber,
  getAllowedNextStatuses,
} from "../orders";

describe("orders domain logic", () => {
  it("generates deterministic order and receipt numbers in Asia/Jakarta date", () => {
    const sampleDate = new Date("2026-12-24T17:30:00Z"); // 2026-12-25 00:30 WIB
    expect(generateOrderNumber(sampleDate, "ab12")).toBe("ORD-20261225-AB12");
    expect(generateReceiptNumber(sampleDate, "9x8y")).toBe("INV-20261225-9X8Y");

    const token = generateReceiptAccessToken();
    expect(token).toMatch(/^[a-z0-9]{24}$/);
  });

  it("calculates cash change and shortage accurately", () => {
    expect(calculateCashChange(56000, 100000)).toEqual({
      isSufficient: true,
      change: 44000,
      shortage: 0,
    });

    expect(calculateCashChange(56000, 56000)).toEqual({
      isSufficient: true,
      change: 0,
      shortage: 0,
    });

    expect(calculateCashChange(56000, 50000)).toEqual({
      isSufficient: false,
      change: 0,
      shortage: 6000,
    });

    expect(() => calculateCashChange(-1, 50000)).toThrow();
    expect(() => calculateCashChange(50000, -10)).toThrow();
  });

  it("computes positive and negative sales summary deltas cleanly", () => {
    const kiosOrder = {
      channel: "kios_pos" as const,
      totalAmount: 278000,
      totalCogs: 240000,
      totalWeightKg: 10,
      paymentMethod: "cash" as const,
    };

    expect(buildSalesSummaryDelta(kiosOrder, 1)).toEqual({
      totalRevenue: 278000,
      totalCogs: 240000,
      grossProfit: 38000,
      netProfitAfterDamage: 38000,
      totalOrders: 1,
      totalKgSold: 10,
      kiosRevenue: 278000,
      onlineRevenue: 0,
      paymentMethod: "cash",
      paymentAmountDelta: 278000,
    });

    const onlineOrder = {
      channel: "online" as const,
      totalAmount: 66000,
      totalCogs: 48000,
      totalWeightKg: 2,
      paymentMethod: "cod" as const,
    };

    expect(buildSalesSummaryDelta(onlineOrder, -1)).toEqual({
      totalRevenue: -66000,
      totalCogs: -48000,
      grossProfit: -18000,
      netProfitAfterDamage: -18000,
      totalOrders: -1,
      totalKgSold: -2,
      kiosRevenue: 0,
      onlineRevenue: -66000,
      paymentMethod: "cod",
      paymentAmountDelta: -66000,
    });
  });

  it("enforces void permissions strictly to admin and owner on active orders", () => {
    expect(
      canVoidOrder("owner", { orderStatus: "completed", paymentStatus: "paid" }),
    ).toBe(true);
    expect(
      canVoidOrder("admin", { orderStatus: "confirmed", paymentStatus: "pending" }),
    ).toBe(true);
    expect(
      canVoidOrder("karyawan", { orderStatus: "confirmed", paymentStatus: "pending" }),
    ).toBe(false);
    expect(
      canVoidOrder("owner", { orderStatus: "cancelled", paymentStatus: "voided" }),
    ).toBe(false);
  });

  it("enforces manual delivery fee adjustment rules by role, status, and store setting", () => {
    const pendingDelivery = {
      channel: "online" as const,
      deliveryMethod: "delivery" as const,
      paymentStatus: "pending" as const,
      orderStatus: "confirmed" as const,
    };

    expect(canAdjustDeliveryFee("owner", pendingDelivery, false)).toBe(true);
    expect(canAdjustDeliveryFee("admin", pendingDelivery, false)).toBe(true);
    expect(canAdjustDeliveryFee("karyawan", pendingDelivery, true)).toBe(true);
    expect(canAdjustDeliveryFee("karyawan", pendingDelivery, false)).toBe(false);
    expect(canAdjustDeliveryFee("customer", pendingDelivery, true)).toBe(false);

    expect(
      canAdjustDeliveryFee(
        "owner",
        { ...pendingDelivery, paymentStatus: "paid" },
        true,
      ),
    ).toBe(false);

    expect(
      canAdjustDeliveryFee(
        "karyawan",
        { ...pendingDelivery, orderStatus: "out_for_delivery" },
        true,
      ),
    ).toBe(false);

    expect(
      canAdjustDeliveryFee(
        "owner",
        { ...pendingDelivery, deliveryMethod: "pickup" },
        true,
      ),
    ).toBe(false);
  });

  it("computes valid next statuses for pickup vs delivery and blocks terminal orders", () => {
    expect(
      getAllowedNextStatuses({
        deliveryMethod: "delivery",
        orderStatus: "confirmed",
        paymentStatus: "pending",
      }),
    ).toEqual(["processing", "out_for_delivery", "completed"]);

    expect(
      getAllowedNextStatuses({
        deliveryMethod: "pickup",
        orderStatus: "confirmed",
        paymentStatus: "pending",
      }),
    ).toEqual(["processing", "ready", "completed"]);

    expect(
      getAllowedNextStatuses({
        deliveryMethod: "delivery",
        orderStatus: "completed",
        paymentStatus: "paid",
      }),
    ).toEqual([]);

    expect(
      getAllowedNextStatuses({
        deliveryMethod: "delivery",
        orderStatus: "cancelled",
        paymentStatus: "voided",
      }),
    ).toEqual([]);
  });

  it("builds Google Maps and WhatsApp helper links cleanly", () => {
    expect(buildGoogleMapsSearchUrl("Jl. Mawar No. 10", "Depan Masjid")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Jl.%20Mawar%20No.%2010%2C%20Depan%20Masjid",
    );

    const quickMsg = buildQuickOrderWhatsappMessage({
      storeName: "Diamond Egg Suppliers",
      productName: "Telur Ayam Negeri",
      unitType: "crate",
      quantity: 2,
      weightKg: 20,
      estimatedSubtotal: 556000,
      deliveryMethod: "delivery",
    });
    expect(quickMsg).toContain("2 peti (20 kg");
    expect(quickMsg).toContain("Rp 556.000");

    const proofMsg = buildTransferProofWhatsappMessage(
      {
        orderNumber: "ORD-20261224-ABCD",
        customerName: "Rina",
        totalAmount: 94000,
        paymentMethod: "transfer",
        totalWeightKg: 3,
      },
      "Diamond Egg Suppliers",
    );
    expect(proofMsg).toContain("ORD-20261224-ABCD");
    expect(proofMsg).toContain("Rp 94.000");

    const receiptMsg = buildReceiptWhatsappMessage(
      {
        receiptNumber: "INV-20261224-ABCD",
        customerName: "Rina",
        itemsSnapshot: [
          {
            productId: "telur-ayam-negeri",
            name: "Telur Ayam Negeri",
            unitType: "kg",
            qty: 2.5,
            weightKg: 2.5,
            unitPrice: 28000,
            costPerKgAtSale: 24000,
            subtotal: 70000,
          },
        ],
        deliveryFee: 10000,
        totalAmount: 80000,
        paymentMethod: "cod",
        paymentStatus: "paid",
      },
      "https://example.com/nota/r1?token=abc",
      "Diamond Egg Suppliers",
    );
    expect(receiptMsg).toContain("INV-20261224-ABCD");
    expect(receiptMsg).toContain("Ongkos Kirim: Rp 10.000");
    expect(receiptMsg).toContain("https://example.com/nota/r1?token=abc");
  });
});
