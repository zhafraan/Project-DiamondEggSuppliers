import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import {
  demoFetchDailySalesReport,
  demoFetchMonthlySalesReport,
  demoFetchSalesSummariesByDateRange,
  demoSubscribeAuditLogs,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { getMonthDateBounds, isValidMonthKey } from "@/lib/domain/date";
import {
  aggregateSalesSummaries,
  createEmptySalesSummary,
  normalizePaymentBreakdown,
  validateCustomDateRange,
} from "@/lib/domain/reports";
import { roundKg } from "@/lib/domain/stock";
import type { AuditLog, SalesSummary, UserRole } from "@/types/domain";
import { getFirebaseDb, toIsoDateString } from "./client";
import {
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
} from "./network-status";

function toFiniteRoundedInt(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) ? Math.round(raw) : 0;
}

function toFiniteKg(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) ? roundKg(raw) : 0;
}

/**
 * Parses a Firestore sales_summaries document defensively.
 * Handles docs initialized by recordDamagedStock where breakdownByPaymentMethod may be absent.
 */
export function parseSalesSummary(
  id: string,
  data: Record<string, unknown>,
): SalesSummary {
  const inferredType = id.startsWith("monthly_") ? "monthly" : "daily";
  const periodType: "daily" | "monthly" =
    data.periodType === "monthly" || data.periodType === "daily"
      ? data.periodType
      : inferredType;

  const inferredKey = id.replace(/^(daily|monthly)_/, "");
  const periodKey =
    typeof data.periodKey === "string" && data.periodKey.trim().length > 0
      ? data.periodKey.trim()
      : inferredKey;

  const rawBreakdown =
    data.breakdownByPaymentMethod &&
    typeof data.breakdownByPaymentMethod === "object"
      ? (data.breakdownByPaymentMethod as Record<string, number>)
      : {};

  return {
    id,
    periodType,
    periodKey,
    totalRevenue: toFiniteRoundedInt(data.totalRevenue),
    totalCogs: toFiniteRoundedInt(data.totalCogs),
    grossProfit: toFiniteRoundedInt(data.grossProfit),
    totalDamagedKg: toFiniteKg(data.totalDamagedKg),
    totalDamageLoss: toFiniteRoundedInt(data.totalDamageLoss),
    netProfitAfterDamage: toFiniteRoundedInt(data.netProfitAfterDamage),
    totalOrders: toFiniteRoundedInt(data.totalOrders),
    totalKgSold: toFiniteKg(data.totalKgSold),
    kiosRevenue: toFiniteRoundedInt(data.kiosRevenue),
    onlineRevenue: toFiniteRoundedInt(data.onlineRevenue),
    breakdownByPaymentMethod: normalizePaymentBreakdown(rawBreakdown),
    updatedAt: toIsoDateString(data.updatedAt),
  };
}

export function parseAuditLog(
  id: string,
  data: Record<string, unknown>,
): AuditLog {
  const rawRole = String(data.actorRole ?? "admin");
  const actorRole: UserRole =
    rawRole === "owner" ||
    rawRole === "admin" ||
    rawRole === "karyawan" ||
    rawRole === "customer"
      ? rawRole
      : "admin";

  const beforeData =
    data.beforeData && typeof data.beforeData === "object"
      ? (data.beforeData as Record<string, unknown>)
      : undefined;
  const afterData =
    data.afterData && typeof data.afterData === "object"
      ? (data.afterData as Record<string, unknown>)
      : undefined;

  return {
    id,
    actorId: typeof data.actorId === "string" ? data.actorId : "",
    actorRole,
    action: typeof data.action === "string" ? data.action : "UNKNOWN_ACTION",
    targetCollection:
      typeof data.targetCollection === "string" ? data.targetCollection : "-",
    targetId: typeof data.targetId === "string" ? data.targetId : "-",
    beforeData,
    afterData,
    reason: typeof data.reason === "string" ? data.reason : undefined,
    createdAt: toIsoDateString(data.createdAt),
  };
}

export interface SalesReportResult {
  summary: SalesSummary;
  dailyRows: SalesSummary[];
  hasData: boolean;
}

export async function fetchDailySalesReport(
  dateKey: string,
): Promise<SalesReportResult> {
  if (isDemoSessionActive()) {
    return demoFetchDailySalesReport(dateKey);
  }
  const validation = validateCustomDateRange(dateKey, dateKey);
  if (!validation.ok) {
    throw new Error(validation.reason ?? "Tanggal laporan tidak valid.");
  }

  const db = getFirebaseDb();
  const dailyId = `daily_${dateKey}`;
  try {
    const snap = await getDoc(doc(db, "sales_summaries", dailyId));
    reportFirestoreSyncHealthy();
    if (!snap.exists()) {
      const empty = createEmptySalesSummary("daily", dateKey);
      return { summary: empty, dailyRows: [], hasData: false };
    }
    const parsed = parseSalesSummary(
      snap.id,
      snap.data() as Record<string, unknown>,
    );
    return {
      summary: parsed,
      dailyRows: [parsed],
      hasData: true,
    };
  } catch (error) {
    reportFirestoreSyncError(error);
    throw error instanceof Error
      ? error
      : new Error("Gagal memuat laporan harian.");
  }
}

export async function fetchSalesSummariesByDateRange(
  startDate: string,
  endDate: string,
): Promise<SalesReportResult> {
  if (isDemoSessionActive()) {
    return demoFetchSalesSummariesByDateRange(startDate, endDate);
  }
  const validation = validateCustomDateRange(startDate, endDate);
  if (!validation.ok) {
    throw new Error(validation.reason ?? "Rentang tanggal tidak valid.");
  }

  const db = getFirebaseDb();
  const startId = `daily_${startDate}`;
  const endId = `daily_${endDate}`;

  try {
    // Querying by documentId() uses Firestore's built-in __name__ index without extra composite indexes.
    const rangeQuery = query(
      collection(db, "sales_summaries"),
      where(documentId(), ">=", startId),
      where(documentId(), "<=", endId),
      orderBy(documentId(), "asc"),
    );

    const snap = await getDocs(rangeQuery);
    reportFirestoreSyncHealthy();

    const dailyRows = snap.docs
      .map((item) =>
        parseSalesSummary(item.id, item.data() as Record<string, unknown>),
      )
      .filter((item) => item.periodType === "daily")
      .sort((a, b) => a.periodKey.localeCompare(b.periodKey));

    const label =
      startDate === endDate ? startDate : `${startDate} s.d. ${endDate}`;

    if (dailyRows.length === 0) {
      return {
        summary: createEmptySalesSummary("daily", label),
        dailyRows: [],
        hasData: false,
      };
    }

    return {
      summary: aggregateSalesSummaries(dailyRows, label, "daily"),
      dailyRows,
      hasData: true,
    };
  } catch (error) {
    reportFirestoreSyncError(error);
    throw error instanceof Error
      ? error
      : new Error("Gagal memuat laporan rentang tanggal.");
  }
}

export async function fetchMonthlySalesReport(
  monthKey: string,
): Promise<SalesReportResult> {
  if (isDemoSessionActive()) {
    return demoFetchMonthlySalesReport(monthKey);
  }
  if (!isValidMonthKey(monthKey)) {
    throw new Error("Format bulan harus YYYY-MM dengan bulan 01 sampai 12.");
  }

  const { startDate, endDate } = getMonthDateBounds(monthKey);
  const db = getFirebaseDb();
  const monthlyId = `monthly_${monthKey}`;

  try {
    const [monthlySnap, dailyRangeResult] = await Promise.all([
      getDoc(doc(db, "sales_summaries", monthlyId)),
      fetchSalesSummariesByDateRange(startDate, endDate),
    ]);

    reportFirestoreSyncHealthy();

    if (monthlySnap.exists()) {
      const monthlySummary = parseSalesSummary(
        monthlySnap.id,
        monthlySnap.data() as Record<string, unknown>,
      );
      return {
        summary: monthlySummary,
        dailyRows: dailyRangeResult.dailyRows,
        hasData: true,
      };
    }

    if (dailyRangeResult.hasData) {
      return {
        summary: aggregateSalesSummaries(
          dailyRangeResult.dailyRows,
          monthKey,
          "monthly",
        ),
        dailyRows: dailyRangeResult.dailyRows,
        hasData: true,
      };
    }

    return {
      summary: createEmptySalesSummary("monthly", monthKey),
      dailyRows: [],
      hasData: false,
    };
  } catch (error) {
    reportFirestoreSyncError(error);
    throw error instanceof Error
      ? error
      : new Error("Gagal memuat laporan bulanan.");
  }
}

export function subscribeAuditLogs(
  maxItems: number,
  onData: (logs: AuditLog[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeAuditLogs(maxItems, onData);
  }
  const db = getFirebaseDb();
  const logsQuery = query(
    collection(db, "audit_logs"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );

  return onSnapshot(
    logsQuery,
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      const logs = snapshot.docs.map((item) =>
        parseAuditLog(item.id, item.data() as Record<string, unknown>),
      );
      onData(logs);
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(
          error.message || "Gagal memuat riwayat aktivitas.",
        ),
      );
    },
  );
}
