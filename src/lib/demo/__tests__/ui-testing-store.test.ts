import { beforeEach, describe, expect, it } from "vitest";
import {
  demoCreateOnlineOrder,
  demoCreatePosTransaction,
  demoFetchDailySalesReport,
  demoGetReceiptById,
  demoRecordDamagedStock,
  demoRecordStockIn,
  demoSubscribeAuditLogs,
  demoSubscribeMainProduct,
  demoUpdateOrderProgress,
  demoUpdateProductPricingAndSettings,
  demoVoidOrderTransaction,
  getActiveDemoRole,
  getDemoProfileForRole,
  isDemoSessionActive,
  resetDemoDatabase,
  setActiveDemoRole,
} from "../ui-testing-store";
import { getPeriodKeys } from "@/lib/domain/date";
import type { AuditLog, Product } from "@/types/domain";

describe("UI Testing Demo Store", () => {
  beforeEach(() => {
    setActiveDemoRole(null);
    resetDemoDatabase();
  });

  it("activates and switches roles cleanly for Owner, Karyawan, and Pembeli", () => {
    expect(isDemoSessionActive()).toBe(false);
    expect(getActiveDemoRole()).toBeNull();

    const owner = setActiveDemoRole("owner");
    expect(isDemoSessionActive()).toBe(true);
    expect(owner?.role).toBe("owner");

    const karyawan = setActiveDemoRole("karyawan");
    expect(karyawan?.role).toBe("karyawan");

    const pembeli = setActiveDemoRole("customer");
    expect(pembeli?.role).toBe("customer");

    setActiveDemoRole(null);
    expect(isDemoSessionActive()).toBe(false);
  });

  it("processes POS sale, deducts stock, issues receipt, and updates daily sales report", () => {
    const owner = setActiveDemoRole("owner")!;
    let currentProduct: Product | null = null;
    const unsub = demoSubscribeMainProduct((p) => {
      currentProduct = p;
    });

    const initialStock = currentProduct!.stockInKg;
    const todayKey = getPeriodKeys(new Date()).dailyKey;
    const beforeReport = demoFetchDailySalesReport(todayKey);

    const sale = demoCreatePosTransaction({
      actor: { id: owner.id, name: owner.name, role: owner.role },
      unitType: "kg",
      quantity: 2,
      paymentMethod: "cash",
      cashReceived: 100000,
    });

    expect(sale.order.totalWeightKg).toBe(2);
    expect(sale.cashChange).toBe(100000 - sale.order.totalAmount);
    expect(sale.stockAfterKg).toBe(initialStock - 2);
    expect(demoGetReceiptById(sale.receipt.id)?.receiptNumber).toBe(
      sale.receipt.receiptNumber,
    );

    const afterReport = demoFetchDailySalesReport(todayKey);
    expect(afterReport.summary.totalRevenue).toBe(
      beforeReport.summary.totalRevenue + sale.order.totalAmount,
    );

    unsub();
  });

  it("supports restock, damaged egg logging, and role restrictions for Karyawan vs Owner", () => {
    const karyawan = getDemoProfileForRole("karyawan");
    const owner = getDemoProfileForRole("owner");

    const restock = demoRecordStockIn({
      actor: karyawan,
      unitType: "crate",
      quantity: 2,
      costPerKg: 25000,
      note: "Restock simulasi",
    });
    expect(restock.addedKg).toBe(20);

    const damaged = demoRecordDamagedStock({
      actor: karyawan,
      damagedKg: 1,
      note: "Pecah saat bongkar",
    });
    expect(damaged.lossAmount).toBe(25000);

    expect(() =>
      demoUpdateProductPricingAndSettings({
        actor: karyawan,
        pricePerKg: 29000,
        pricePerCrate: 280000,
        minStockThresholdKg: 20,
        isAvailable: true,
        reason: "Uji batas akses",
      }),
    ).toThrow(/Owner dan Admin/);

    demoUpdateProductPricingAndSettings({
      actor: owner,
      pricePerKg: 29000,
      pricePerCrate: 280000,
      minStockThresholdKg: 20,
      isAvailable: true,
      reason: "Pembaruan harga uji",
    });

    let logs: AuditLog[] = [];
    const unsubAudit = demoSubscribeAuditLogs(10, (next) => {
      logs = next;
    });
    expect(logs[0]?.action).toBe("UPDATE_PRODUCT_PRICING");
    unsubAudit();
  });

  it("supports online checkout, order progression, and Owner void with stock restoration", () => {
    const customer = getDemoProfileForRole("customer");
    const karyawan = getDemoProfileForRole("karyawan");
    const owner = getDemoProfileForRole("owner");

    let currentProduct: Product | null = null;
    const unsub = demoSubscribeMainProduct((p) => {
      currentProduct = p;
    });
    const stockBefore = currentProduct!.stockInKg;

    const created = demoCreateOnlineOrder({
      actor: customer,
      unitType: "kg",
      quantity: 3,
      deliveryMethod: "pickup",
      paymentMethod: "cod",
      customerName: customer.name,
      customerPhone: customer.phone,
    });
    expect(currentProduct!.stockInKg).toBe(stockBefore - 3);

    const processed = demoUpdateOrderProgress({
      actor: karyawan,
      orderId: created.order.id,
      nextOrderStatus: "processing",
    });
    expect(processed.orderStatus).toBe("processing");

    expect(() =>
      demoVoidOrderTransaction({
        actor: karyawan,
        orderId: created.order.id,
        reason: "Karyawan tidak boleh void",
      }),
    ).toThrow(/Owner dan Admin/);

    const voided = demoVoidOrderTransaction({
      actor: owner,
      orderId: created.order.id,
      reason: "Pembatalan uji coba oleh Owner",
    });
    expect(voided.orderStatus).toBe("cancelled");
    expect(voided.paymentStatus).toBe("voided");
    expect(currentProduct!.stockInKg).toBe(stockBefore);

    unsub();
  });
});
