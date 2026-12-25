import { describe, expect, it } from "vitest";
import type { AuditLog, Order, SalesSummary } from "@/types/domain";
import {
  aggregateSalesSummaries,
  buildSalesReportCsv,
  buildShiftSummaryFromOrders,
  createEmptySalesSummary,
  escapeCsvCell,
  filterAuditLogs,
  formatAuditSnapshotSummary,
  getAuditActionLabel,
  normalizePaymentBreakdown,
  validateCustomDateRange,
} from "../reports";

describe("Reports domain logic", () => {
  it("aggregates sales summaries defensively when breakdownByPaymentMethod is missing", () => {
    const damageOnlyDoc = {
      ...createEmptySalesSummary("daily", "2026-12-23"),
      totalDamagedKg: 1.5,
      totalDamageLoss: 36000,
      netProfitAfterDamage: -36000,
      breakdownByPaymentMethod: undefined as unknown as Record<string, number>,
      updatedAt: "2026-12-23T10:00:00.000Z",
    };

    const salesDoc: SalesSummary = {
      id: "daily_2026-12-24",
      periodType: "daily",
      periodKey: "2026-12-24",
      totalRevenue: 575000,
      totalCogs: 480000,
      grossProfit: 95000,
      totalDamagedKg: 0.5,
      totalDamageLoss: 12000,
      netProfitAfterDamage: 83000,
      totalOrders: 3,
      totalKgSold: 20.5,
      kiosRevenue: 300000,
      onlineRevenue: 275000,
      breakdownByPaymentMethod: {
        cash: 300000,
        transfer: 275000,
      },
      updatedAt: "2026-12-24T14:00:00.000Z",
    };

    const aggregated = aggregateSalesSummaries(
      [damageOnlyDoc, salesDoc],
      "2026-12-23 s.d. 2026-12-24",
    );

    expect(aggregated.totalRevenue).toBe(575000);
    expect(aggregated.totalCogs).toBe(480000);
    expect(aggregated.grossProfit).toBe(95000);
    expect(aggregated.totalDamagedKg).toBe(2);
    expect(aggregated.totalDamageLoss).toBe(48000);
    expect(aggregated.netProfitAfterDamage).toBe(47000);
    expect(aggregated.totalOrders).toBe(3);
    expect(aggregated.totalKgSold).toBe(20.5);
    expect(aggregated.kiosRevenue).toBe(300000);
    expect(aggregated.onlineRevenue).toBe(275000);
    expect(aggregated.breakdownByPaymentMethod).toEqual({
      cash: 300000,
      transfer: 275000,
    });
    expect(aggregated.updatedAt).toBe("2026-12-24T14:00:00.000Z");
  });

  it("validates custom date ranges including leap years, inverted dates, and max span", () => {
    expect(validateCustomDateRange("2026-12-01", "2026-12-25")).toEqual({
      ok: true,
      dayCount: 25,
    });
    expect(validateCustomDateRange("2026-12-25", "2026-12-01").ok).toBe(false);
    expect(validateCustomDateRange("2026-02-29", "2026-03-01").ok).toBe(false);
    expect(validateCustomDateRange("2024-02-29", "2024-03-01")).toEqual({
      ok: true,
      dayCount: 2,
    });
    expect(validateCustomDateRange("2024-01-01", "2026-12-31").ok).toBe(false);
  });

  it("computes Karyawan shift summary from today's paid orders without exposing HPP or profit", () => {
    const baseOrder: Order = {
      id: "ord-1",
      orderNumber: "ORD-20261225-AAAA",
      channel: "kios_pos",
      customerId: "",
      customerName: "Pelanggan Kios",
      customerPhone: "",
      items: [],
      totalWeightKg: 10,
      subtotalAmount: 278000,
      totalCogs: 240000,
      deliveryFee: 0,
      totalAmount: 278000,
      deliveryMethod: "walk_in",
      paymentMethod: "cash",
      paymentStatus: "paid",
      orderStatus: "completed",
      createdAt: "2026-12-25T03:00:00.000Z", // 10:00 WIB on 2026-12-25
      updatedAt: "2026-12-25T03:00:00.000Z",
    };

    const orders: Order[] = [
      baseOrder,
      {
        ...baseOrder,
        id: "ord-2",
        channel: "online",
        paymentMethod: "cod",
        totalWeightKg: 2.5,
        totalAmount: 81250,
        createdAt: "2026-12-25T05:00:00.000Z",
      },
      {
        ...baseOrder,
        id: "ord-pending",
        paymentStatus: "pending",
        orderStatus: "confirmed",
        totalAmount: 50000,
      },
      {
        ...baseOrder,
        id: "ord-voided",
        paymentStatus: "voided",
        orderStatus: "cancelled",
        totalAmount: 100000,
      },
      {
        ...baseOrder,
        id: "ord-yesterday",
        createdAt: "2026-12-24T10:00:00.000Z", // 17:00 WIB on 2026-12-24
      },
    ];

    const shift = buildShiftSummaryFromOrders(orders, "2026-12-25");
    expect(shift).toEqual({
      dateKey: "2026-12-25",
      totalRevenue: 359250,
      kiosRevenue: 278000,
      onlineRevenue: 81250,
      totalOrders: 2,
      totalKgSold: 12.5,
      breakdownByPaymentMethod: {
        cash: 278000,
        cod: 81250,
      },
    });
    expect("totalCogs" in shift).toBe(false);
    expect("grossProfit" in shift).toBe(false);
    expect("netProfitAfterDamage" in shift).toBe(false);
  });

  it("escapes CSV cells safely and neutralizes formula injection", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+1+2")).toBe("'+1+2");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Telur "Ayam", Negeri')).toBe('"Telur ""Ayam"", Negeri"');
    expect(escapeCsvCell(-36000)).toBe("-36000");
  });

  it("generates UTF-8 BOM sales CSV with breakdown columns and TOTAL footer", () => {
    const row: SalesSummary = {
      id: "daily_2026-12-25",
      periodType: "daily",
      periodKey: "2026-12-25",
      totalRevenue: 300000,
      totalCogs: 240000,
      grossProfit: 60000,
      totalDamagedKg: 0.5,
      totalDamageLoss: 12000,
      netProfitAfterDamage: 48000,
      totalOrders: 2,
      totalKgSold: 10,
      kiosRevenue: 200000,
      onlineRevenue: 100000,
      breakdownByPaymentMethod: { cash: 200000, qris_store: 100000 },
      updatedAt: "2026-12-25T05:00:00.000Z",
    };

    const csv = buildSalesReportCsv([row], row, "25 Des 2026", 10);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Total Omzet (Rp)");
    expect(lines[1]).toBe(
      "2026-12-25,2,10,1,200000,100000,300000,240000,60000,0.5,12000,48000,200000,0,100000,0",
    );
    expect(lines[2]).toContain("TOTAL (25 Des 2026)");
  });

  it("filters audit logs and formats readable snapshots", () => {
    const logs: AuditLog[] = [
      {
        id: "a1",
        actorId: "owner-1",
        actorRole: "owner",
        action: "VOID_ORDER",
        targetCollection: "orders",
        targetId: "ord-1",
        beforeData: { totalAmount: 280000 },
        afterData: { paymentStatus: "voided" },
        reason: "Pembeli batal pesan",
        createdAt: "2026-12-25T02:00:00.000Z",
      },
      {
        id: "a2",
        actorId: "admin-1",
        actorRole: "admin",
        action: "UPDATE_STORE_SETTINGS",
        targetCollection: "settings",
        targetId: "store_config",
        reason: "Ganti nomor rekening BCA",
        createdAt: "2026-12-25T03:00:00.000Z",
      },
    ];

    expect(filterAuditLogs(logs, "VOID_ORDER", "")).toHaveLength(1);
    expect(filterAuditLogs(logs, "all", "rekening")).toHaveLength(1);
    expect(getAuditActionLabel("UPDATE_STORE_SETTINGS")).toBe(
      "Ubah Pengaturan Toko",
    );
    expect(
      formatAuditSnapshotSummary({ allowManualDeliveryFee: false, bank: "" }),
    ).toBe("allowManualDeliveryFee: Tidak | bank: (kosong)");
    expect(normalizePaymentBreakdown(undefined)).toEqual({});
  });
});
