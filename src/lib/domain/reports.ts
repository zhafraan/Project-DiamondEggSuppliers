import type { AuditLog, Order, SalesSummary } from "@/types/domain";
import { getPeriodKeys } from "./date";
import { CRATE_WEIGHT_KG, roundKg } from "./stock";

export type ReportPeriodMode = "daily" | "monthly" | "custom";

export const PAYMENT_METHOD_KEYS = [
  "cash",
  "transfer",
  "qris_store",
  "cod",
] as const;

export function createEmptySalesSummary(
  periodType: "daily" | "monthly",
  periodKey: string,
): SalesSummary {
  return {
    id: `${periodType}_${periodKey}`,
    periodType,
    periodKey,
    totalRevenue: 0,
    totalCogs: 0,
    grossProfit: 0,
    totalDamagedKg: 0,
    totalDamageLoss: 0,
    netProfitAfterDamage: 0,
    totalOrders: 0,
    totalKgSold: 0,
    kiosRevenue: 0,
    onlineRevenue: 0,
    breakdownByPaymentMethod: {},
    updatedAt: "",
  };
}

export function normalizePaymentBreakdown(
  raw: Record<string, number> | null | undefined,
): Record<string, number> {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  const clean: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "number" && Number.isFinite(value)) {
      clean[key] = Math.round(value);
    }
  }
  return clean;
}

export function aggregateSalesSummaries(
  summaries: readonly SalesSummary[],
  periodKeyLabel: string,
  periodType: "daily" | "monthly" = "daily",
): SalesSummary {
  const result = createEmptySalesSummary(periodType, periodKeyLabel);
  const breakdown: Record<string, number> = {};
  let latestUpdatedAt = "";

  for (const item of summaries) {
    result.totalRevenue += Math.round(item.totalRevenue || 0);
    result.totalCogs += Math.round(item.totalCogs || 0);
    result.grossProfit += Math.round(item.grossProfit || 0);
    result.totalDamagedKg = roundKg(
      result.totalDamagedKg + (item.totalDamagedKg || 0),
    );
    result.totalDamageLoss += Math.round(item.totalDamageLoss || 0);
    result.netProfitAfterDamage += Math.round(item.netProfitAfterDamage || 0);
    result.totalOrders += Math.round(item.totalOrders || 0);
    result.totalKgSold = roundKg(result.totalKgSold + (item.totalKgSold || 0));
    result.kiosRevenue += Math.round(item.kiosRevenue || 0);
    result.onlineRevenue += Math.round(item.onlineRevenue || 0);

    const itemBreakdown = normalizePaymentBreakdown(
      item.breakdownByPaymentMethod ?? {},
    );
    for (const [method, amount] of Object.entries(itemBreakdown)) {
      breakdown[method] = (breakdown[method] ?? 0) + amount;
    }

    if (item.updatedAt && item.updatedAt > latestUpdatedAt) {
      latestUpdatedAt = item.updatedAt;
    }
  }

  result.breakdownByPaymentMethod = breakdown;
  result.updatedAt = latestUpdatedAt;
  return result;
}

export interface DateRangeValidationResult {
  ok: boolean;
  reason?: string;
  dayCount?: number;
}

function parseStrictIsoDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const parts = dateStr.split("-").map(Number);
  const y = parts[0];
  const m = parts[1];
  const d = parts[2];
  if (y === undefined || m === undefined || d === undefined) {
    return null;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function validateCustomDateRange(
  startDate: string,
  endDate: string,
  maxDays = 366,
): DateRangeValidationResult {
  const start = parseStrictIsoDate(startDate);
  const end = parseStrictIsoDate(endDate);

  if (!start || !end) {
    return {
      ok: false,
      reason: "Format tanggal harus YYYY-MM-DD dan merupakan tanggal kalender valid.",
    };
  }

  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) {
    return {
      ok: false,
      reason: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.",
    };
  }

  const dayCount = Math.floor(diffMs / 86_400_000) + 1;
  if (dayCount > maxDays) {
    return {
      ok: false,
      reason: `Rentang tanggal maksimal adalah ${maxDays} hari dalam satu kali muat.`,
    };
  }

  return { ok: true, dayCount };
}

export interface KaryawanShiftSummary {
  dateKey: string;
  totalRevenue: number;
  kiosRevenue: number;
  onlineRevenue: number;
  totalOrders: number;
  totalKgSold: number;
  breakdownByPaymentMethod: Record<string, number>;
}

/**
 * Shift summary strictly for Karyawan view: computes revenue and sold weight
 * from paid, non-cancelled orders on the target WIB date without exposing
 * HPP (COGS) or profit figures.
 */
export function buildShiftSummaryFromOrders(
  orders: readonly Order[],
  dateKey: string,
): KaryawanShiftSummary {
  let totalRevenue = 0;
  let kiosRevenue = 0;
  let onlineRevenue = 0;
  let totalOrders = 0;
  let totalKgSold = 0;
  const breakdown: Record<string, number> = {};

  for (const order of orders) {
    if (order.paymentStatus !== "paid" || order.orderStatus === "cancelled") {
      continue;
    }

    const orderDate = new Date(order.createdAt);
    if (Number.isNaN(orderDate.getTime())) {
      continue;
    }

    const { dailyKey } = getPeriodKeys(orderDate);
    if (dailyKey !== dateKey) {
      continue;
    }

    const amount = Math.round(order.totalAmount || 0);
    totalRevenue += amount;
    if (order.channel === "kios_pos") {
      kiosRevenue += amount;
    } else {
      onlineRevenue += amount;
    }
    totalOrders += 1;
    totalKgSold = roundKg(totalKgSold + (order.totalWeightKg || 0));
    breakdown[order.paymentMethod] =
      (breakdown[order.paymentMethod] ?? 0) + amount;
  }

  return {
    dateKey,
    totalRevenue,
    kiosRevenue,
    onlineRevenue,
    totalOrders,
    totalKgSold,
    breakdownByPaymentMethod: breakdown,
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "0";
  }

  let text = String(value);
  // Neutralize spreadsheet formula injection characters (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildSalesReportCsv(
  rows: readonly SalesSummary[],
  aggregate: SalesSummary,
  periodLabel: string,
  crateWeightKg: number = CRATE_WEIGHT_KG,
): string {
  const safeCrateWeight = crateWeightKg > 0 ? crateWeightKg : CRATE_WEIGHT_KG;

  const headers = [
    "Periode",
    "Jumlah Transaksi",
    "Total Berat Terjual (kg)",
    `Ekuivalen Peti (${safeCrateWeight} kg)`,
    "Omzet Kasir Kios (Rp)",
    "Omzet Online (Rp)",
    "Total Omzet (Rp)",
    "Estimasi HPP (Rp)",
    "Laba Kotor (Rp)",
    "Telur Pecah/Susut (kg)",
    "Kerugian Susut (Rp)",
    "Laba Bersih Setelah Susut (Rp)",
    "Tunai (Rp)",
    "Transfer Bank (Rp)",
    "QRIS Toko (Rp)",
    "COD (Rp)",
  ];

  const toRow = (label: string, s: SalesSummary): string => {
    const breakdown = normalizePaymentBreakdown(
      s.breakdownByPaymentMethod ?? {},
    );
    const crates = Number((s.totalKgSold / safeCrateWeight).toFixed(2));
    return [
      label,
      s.totalOrders,
      s.totalKgSold,
      crates,
      s.kiosRevenue,
      s.onlineRevenue,
      s.totalRevenue,
      s.totalCogs,
      s.grossProfit,
      s.totalDamagedKg,
      s.totalDamageLoss,
      s.netProfitAfterDamage,
      breakdown.cash ?? 0,
      breakdown.transfer ?? 0,
      breakdown.qris_store ?? 0,
      breakdown.cod ?? 0,
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(",");
  };

  const lines = [headers.map((h) => escapeCsvCell(h)).join(",")];
  for (const row of rows) {
    lines.push(toRow(row.periodKey, row));
  }
  lines.push(toRow(`TOTAL (${periodLabel})`, aggregate));

  // Prefix UTF-8 BOM so Microsoft Excel opens Indonesian characters cleanly
  return `\uFEFF${lines.join("\r\n")}`;
}

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  VOID_ORDER: "Void / Pembatalan Pesanan",
  UPDATE_PRODUCT_PRICING: "Ubah Harga & Batas Stok",
  STOCK_ADJUSTMENT: "Opname / Penyesuaian Stok",
  ADJUST_DELIVERY_FEE: "Penyesuaian Ongkos Kirim",
  UPDATE_USER_ROLE_OR_STATUS: "Ubah Role / Status User",
  UPDATE_STORE_SETTINGS: "Ubah Pengaturan Toko",
};

export function getAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

export function formatAuditSnapshotSummary(
  data: Record<string, unknown> | undefined,
): string {
  if (!data || typeof data !== "object") {
    return "-";
  }
  const entries = Object.entries(data);
  if (entries.length === 0) {
    return "-";
  }
  return entries
    .map(([key, value]) => {
      if (value === null || value === undefined || value === "") {
        return `${key}: (kosong)`;
      }
      if (typeof value === "boolean") {
        return `${key}: ${value ? "Ya" : "Tidak"}`;
      }
      if (typeof value === "object") {
        return `${key}: ${JSON.stringify(value)}`;
      }
      return `${key}: ${String(value)}`;
    })
    .join(" | ");
}

export function filterAuditLogs(
  logs: readonly AuditLog[],
  actionFilter: string,
  searchQuery: string,
): AuditLog[] {
  const keyword = searchQuery.trim().toLowerCase();
  return logs.filter((log) => {
    if (actionFilter !== "all" && log.action !== actionFilter) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    return (
      log.action.toLowerCase().includes(keyword) ||
      getAuditActionLabel(log.action).toLowerCase().includes(keyword) ||
      (log.reason ?? "").toLowerCase().includes(keyword) ||
      log.targetCollection.toLowerCase().includes(keyword) ||
      log.targetId.toLowerCase().includes(keyword) ||
      log.actorId.toLowerCase().includes(keyword) ||
      log.actorRole.toLowerCase().includes(keyword)
    );
  });
}
