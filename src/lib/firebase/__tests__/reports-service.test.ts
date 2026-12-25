import { describe, expect, it } from "vitest";
import { parseAuditLog, parseSalesSummary } from "../reports-service";

describe("reports-service parsers", () => {
  it("parses sales_summaries initialized by recordDamagedStock without breakdownByPaymentMethod", () => {
    const parsed = parseSalesSummary("daily_2026-12-25", {
      totalDamagedKg: 1.25,
      totalDamageLoss: 30000,
      netProfitAfterDamage: -30000,
    });

    expect(parsed.id).toBe("daily_2026-12-25");
    expect(parsed.periodType).toBe("daily");
    expect(parsed.periodKey).toBe("2026-12-25");
    expect(parsed.totalRevenue).toBe(0);
    expect(parsed.totalDamagedKg).toBe(1.25);
    expect(parsed.totalDamageLoss).toBe(30000);
    expect(parsed.netProfitAfterDamage).toBe(-30000);
    expect(parsed.breakdownByPaymentMethod).toEqual({});
  });

  it("parses monthly sales_summaries with payment breakdown and ignores non-finite values", () => {
    const parsed = parseSalesSummary("monthly_2026-12", {
      periodType: "monthly",
      periodKey: "2026-12",
      totalRevenue: 1250000.4,
      totalCogs: 980000,
      grossProfit: 270000,
      totalOrders: 15,
      totalKgSold: 45.555,
      kiosRevenue: 800000,
      onlineRevenue: 450000,
      breakdownByPaymentMethod: {
        cash: 800000,
        transfer: 450000,
        bad: Number.NaN,
      },
    });

    expect(parsed.periodType).toBe("monthly");
    expect(parsed.totalRevenue).toBe(1250000);
    expect(parsed.totalKgSold).toBe(45.56);
    expect(parsed.breakdownByPaymentMethod).toEqual({
      cash: 800000,
      transfer: 450000,
    });
  });

  it("parses audit_logs safely with fallback values", () => {
    const parsed = parseAuditLog("audit-1", {
      actorId: "u-owner",
      actorRole: "owner",
      action: "VOID_ORDER",
      targetCollection: "orders",
      targetId: "ord-123",
      beforeData: { totalAmount: 100000 },
      afterData: { paymentStatus: "voided" },
      reason: "Salah input berat",
      createdAt: "2026-12-25T01:00:00.000Z",
    });

    expect(parsed).toMatchObject({
      id: "audit-1",
      actorId: "u-owner",
      actorRole: "owner",
      action: "VOID_ORDER",
      targetCollection: "orders",
      targetId: "ord-123",
      reason: "Salah input berat",
    });
  });
});
