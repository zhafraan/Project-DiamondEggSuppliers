"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Download,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { AuditLogsPanel } from "@/components/reports/AuditLogsPanel";
import { KaryawanShiftReport } from "@/components/reports/KaryawanShiftReport";
import { SalesReportChart } from "@/components/reports/SalesReportChart";
import {
  formatIndonesianDate,
  formatIndonesianDateTime,
  formatIndonesianMonth,
  getPeriodKeys,
  isValidDateKey,
  isValidMonthKey,
  shiftDateKey,
} from "@/lib/domain/date";
import { getPaymentMethodLabel } from "@/lib/domain/orders";
import { formatRupiah } from "@/lib/domain/pricing";
import {
  PAYMENT_METHOD_KEYS,
  type ReportPeriodMode,
  buildSalesReportCsv,
  normalizePaymentBreakdown,
  validateCustomDateRange,
} from "@/lib/domain/reports";
import {
  STAFF_ROLES,
  canExportReportsCsv,
  canViewAuditLogs,
  canViewFinancialReports,
} from "@/lib/domain/roles";
import {
  CRATE_WEIGHT_KG,
  formatKgNumber,
  formatStockDisplay,
} from "@/lib/domain/stock";
import {
  type SalesReportResult,
  fetchDailySalesReport,
  fetchMonthlySalesReport,
  fetchSalesSummariesByDateRange,
} from "@/lib/firebase/reports-service";

type ActiveTab = "sales" | "audit";

function FinancialReportsContent() {
  const { profile } = useAuth();
  const initialPeriods = useMemo(() => getPeriodKeys(new Date()), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>("sales");
  const [periodMode, setPeriodMode] = useState<ReportPeriodMode>("daily");
  const [selectedDate, setSelectedDate] = useState(initialPeriods.dailyKey);
  const [selectedMonth, setSelectedMonth] = useState(initialPeriods.monthlyKey);
  const [customStart, setCustomStart] = useState(() =>
    shiftDateKey(initialPeriods.dailyKey, -6),
  );
  const [customEnd, setCustomEnd] = useState(initialPeriods.dailyKey);

  const [reloadNonce, setReloadNonce] = useState(0);
  const [reportState, setReportState] = useState<{
    key: string;
    report: SalesReportResult | null;
    error: string | null;
  }>({
    key: "",
    report: null,
    error: null,
  });

  const requestKey = `${periodMode}:${selectedDate}:${selectedMonth}:${customStart}:${customEnd}:${reloadNonce}`;

  const periodValidation = useMemo(() => {
    if (periodMode === "daily") {
      return isValidDateKey(selectedDate)
        ? { ok: true }
        : {
            ok: false,
            reason: "Pilih tanggal laporan yang valid (YYYY-MM-DD).",
          };
    }
    if (periodMode === "monthly") {
      return isValidMonthKey(selectedMonth)
        ? { ok: true }
        : {
            ok: false,
            reason: "Pilih bulan laporan yang valid (YYYY-MM).",
          };
    }
    return validateCustomDateRange(customStart, customEnd);
  }, [periodMode, selectedDate, selectedMonth, customStart, customEnd]);

  useEffect(() => {
    if (activeTab !== "sales" || !periodValidation.ok) {
      return;
    }

    let cancelled = false;
    const fetchPromise =
      periodMode === "daily"
        ? fetchDailySalesReport(selectedDate)
        : periodMode === "monthly"
          ? fetchMonthlySalesReport(selectedMonth)
          : fetchSalesSummariesByDateRange(customStart, customEnd);

    fetchPromise
      .then((result) => {
        if (cancelled) return;
        setReportState({ key: requestKey, report: result, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setReportState({
          key: requestKey,
          report: null,
          error:
            err instanceof Error
              ? err.message
              : "Gagal memuat data laporan penjualan.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    periodValidation.ok,
    periodMode,
    selectedDate,
    selectedMonth,
    customStart,
    customEnd,
    requestKey,
  ]);

  const loading =
    activeTab === "sales" &&
    periodValidation.ok &&
    reportState.key !== requestKey;
  const error = !periodValidation.ok
    ? (periodValidation.reason ?? "Periode laporan tidak valid.")
    : reportState.key === requestKey
      ? reportState.error
      : null;
  const report =
    periodValidation.ok && reportState.key === requestKey
      ? reportState.report
      : null;

  const periodLabel = useMemo(() => {
    if (periodMode === "daily") {
      return formatIndonesianDate(selectedDate);
    }
    if (periodMode === "monthly") {
      return formatIndonesianMonth(selectedMonth);
    }
    return `${formatIndonesianDate(customStart)} s.d. ${formatIndonesianDate(customEnd)}`;
  }, [periodMode, selectedDate, selectedMonth, customStart, customEnd]);

  const canExport = canExportReportsCsv(profile?.role);
  const canSeeAudit = canViewAuditLogs(profile?.role);

  function handleExportCsv() {
    if (!report || !report.hasData || !canExport) {
      return;
    }
    const rowsForCsv =
      report.dailyRows.length > 0 ? report.dailyRows : [report.summary];
    const csvContent = buildSalesReportCsv(
      rowsForCsv,
      report.summary,
      periodLabel,
      CRATE_WEIGHT_KG,
    );

    const fileSuffix =
      periodMode === "daily"
        ? selectedDate
        : periodMode === "monthly"
          ? selectedMonth
          : `${customStart}_sd_${customEnd}`;

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-diamond-egg-${fileSuffix}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const summary = report?.summary;
  const breakdown = normalizePaymentBreakdown(
    summary?.breakdownByPaymentMethod ?? {},
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
            Laporan Penjualan &amp; Audit
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Pantau omzet kios vs online, estimasi HPP, laba kotor, kerugian
            telur pecah/susut, laba bersih, serta log aksi sensitif.
          </p>
        </div>

        {activeTab === "sales" && canExport && (
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || !report?.hasData}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV (Excel)</span>
          </button>
        )}
      </section>

      <div
        role="tablist"
        aria-label="Pilih tampilan laporan"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "sales"}
          onClick={() => setActiveTab("sales")}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-4 text-sm font-semibold transition-colors ${
            activeTab === "sales"
              ? "bg-primary text-white"
              : "border border-border bg-surface text-ink hover:bg-surface-subtle"
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Laporan Penjualan</span>
        </button>

        {canSeeAudit && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "audit"}
            onClick={() => setActiveTab("audit")}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-4 text-sm font-semibold transition-colors ${
              activeTab === "audit"
                ? "bg-primary text-white"
                : "border border-border bg-surface text-ink hover:bg-surface-subtle"
            }`}
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Log Sensitif (Audit)</span>
          </button>
        )}
      </div>

      {activeTab === "audit" && canSeeAudit ? (
        <AuditLogsPanel />
      ) : (
        <div className="space-y-6">
          <section
            aria-label="Filter periode laporan"
            className="rounded-[20px] border border-border bg-surface p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Mode periode"
              >
                {(
                  [
                    { id: "daily", label: "Harian" },
                    { id: "monthly", label: "Bulanan" },
                    { id: "custom", label: "Rentang Custom" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={periodMode === mode.id}
                    onClick={() => setPeriodMode(mode.id)}
                    className={`min-h-[44px] rounded-[8px] px-4 text-sm font-semibold transition-colors ${
                      periodMode === mode.id
                        ? "bg-primary text-white"
                        : "border border-border bg-canvas text-ink hover:bg-surface-subtle"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                disabled={loading}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>Muat Ulang</span>
              </button>
            </div>

            <div className="mt-4 border-t border-border pt-4">
              {periodMode === "daily" && (
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label
                      htmlFor="report-date"
                      className="block text-xs font-semibold text-ink-muted"
                    >
                      Pilih Tanggal (WIB)
                    </label>
                    <input
                      id="report-date"
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="mt-1.5 min-h-[44px] rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-ink"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(initialPeriods.dailyKey)}
                    className="min-h-[44px] rounded-[8px] border border-border bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedDate(shiftDateKey(initialPeriods.dailyKey, -1))
                    }
                    className="min-h-[44px] rounded-[8px] border border-border bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
                  >
                    Kemarin
                  </button>
                </div>
              )}

              {periodMode === "monthly" && (
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label
                      htmlFor="report-month"
                      className="block text-xs font-semibold text-ink-muted"
                    >
                      Pilih Bulan (WIB)
                    </label>
                    <input
                      id="report-month"
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="mt-1.5 min-h-[44px] rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-ink"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(initialPeriods.monthlyKey)}
                    className="min-h-[44px] rounded-[8px] border border-border bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
                  >
                    Bulan Ini
                  </button>
                </div>
              )}

              {periodMode === "custom" && (
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label
                      htmlFor="report-start"
                      className="block text-xs font-semibold text-ink-muted"
                    >
                      Tanggal Mulai
                    </label>
                    <input
                      id="report-start"
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="mt-1.5 min-h-[44px] rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-ink"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="report-end"
                      className="block text-xs font-semibold text-ink-muted"
                    >
                      Tanggal Akhir
                    </label>
                    <input
                      id="report-end"
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="mt-1.5 min-h-[44px] rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-ink"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStart(shiftDateKey(initialPeriods.dailyKey, -6));
                      setCustomEnd(initialPeriods.dailyKey);
                    }}
                    className="min-h-[44px] rounded-[8px] border border-border bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
                  >
                    7 Hari Terakhir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStart(shiftDateKey(initialPeriods.dailyKey, -29));
                      setCustomEnd(initialPeriods.dailyKey);
                    }}
                    className="min-h-[44px] rounded-[8px] border border-border bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
                  >
                    30 Hari Terakhir
                  </button>
                </div>
              )}
            </div>
          </section>

          {loading && (
            <div
              role="status"
              className="rounded-[20px] border border-border bg-surface p-10 text-center text-sm text-ink-muted"
            >
              Memuat rekap penjualan untuk periode {periodLabel}...
            </div>
          )}

          {!loading && error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[16px] border border-danger/30 bg-red-50 p-4 text-sm text-danger"
            >
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Gagal memuat laporan</p>
                <p className="mt-0.5 text-xs">{error}</p>
              </div>
            </div>
          )}

          {!loading && !error && report && !report.hasData && (
            <div className="rounded-[20px] border border-border bg-surface p-8 text-center">
              <h2 className="font-display text-xl font-bold text-ink">
                Belum Ada Data Penjualan atau Susut
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Tidak ditemukan rekap{" "}
                <code className="rounded-[6px] bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-primary">
                  sales_summaries
                </code>{" "}
                untuk periode <span className="font-semibold text-ink">{periodLabel}</span>.
                Data akan muncul otomatis setelah transaksi lunas atau catatan
                telur pecah disimpan.
              </p>
            </div>
          )}

          {!loading && !error && report && report.hasData && summary && (
            <>
              <section
                aria-label="Ringkasan utama omzet dan laba bersih"
                className="rounded-[24px] bg-deep-dark p-6 text-canvas sm:p-8"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-ink-dark-muted">
                      Periode Laporan: {periodLabel} ({summary.totalOrders}{" "}
                      transaksi lunas)
                    </p>
                    <p className="mt-1.5 font-display text-[32px] font-bold leading-tight text-white tabular-nums sm:text-[40px]">
                      {formatRupiah(summary.totalRevenue)}
                    </p>
                    <p className="mt-1 text-xs text-ink-dark-muted">
                      Omzet Total (Kasir Kios + Online Lunas)
                    </p>
                  </div>

                  <div className="rounded-[16px] border border-white/12 bg-white/6 px-4 py-3 text-left sm:text-right">
                    <p className="text-xs text-ink-dark-muted">
                      Laba Bersih Setelah Susut
                    </p>
                    <p
                      className={`mt-1 font-display text-2xl font-bold tabular-nums ${
                        summary.netProfitAfterDamage < 0
                          ? "text-warning-wash"
                          : "text-accent"
                      }`}
                    >
                      {formatRupiah(summary.netProfitAfterDamage)}
                    </p>
                    {summary.updatedAt && (
                      <p className="mt-0.5 font-mono text-[11px] text-ink-dark-muted">
                        Pembaruan: {formatIndonesianDateTime(summary.updatedAt)}{" "}
                        WIB
                      </p>
                    )}
                  </div>
                </div>

                <dl className="mt-6 grid gap-4 border-t border-white/12 pt-5 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-ink-dark-muted">
                      Omzet Kasir Kios
                    </dt>
                    <dd className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                      {formatRupiah(summary.kiosRevenue)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-dark-muted">
                      Omzet Online Lunas
                    </dt>
                    <dd className="mt-1 font-display text-xl font-bold text-surface-subtle tabular-nums">
                      {formatRupiah(summary.onlineRevenue)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-dark-muted">
                      Total Berat Terjual
                    </dt>
                    <dd className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                      {formatStockDisplay(summary.totalKgSold, CRATE_WEIGHT_KG)}
                    </dd>
                  </div>
                </dl>
              </section>

              <section
                aria-label="Rincian HPP, laba kotor, dan kerugian susut"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="rounded-[16px] border border-border bg-surface p-5">
                  <p className="text-xs font-medium text-ink-muted">
                    Estimasi HPP (Modal)
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
                    {formatRupiah(summary.totalCogs)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Berdasarkan harga modal terakhir saat terjual
                  </p>
                </div>

                <div className="rounded-[16px] border border-border bg-surface p-5">
                  <p className="text-xs font-medium text-ink-muted">
                    Laba Kotor (Sebelum Susut)
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-primary tabular-nums">
                    {formatRupiah(summary.grossProfit)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Omzet Total dikurangi Estimasi HPP
                  </p>
                </div>

                <div className="rounded-[16px] border border-border bg-surface p-5">
                  <p className="text-xs font-medium text-ink-muted">
                    Kerugian Telur Pecah / Susut
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-danger tabular-nums">
                    {formatRupiah(summary.totalDamageLoss)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    Total susut: {formatKgNumber(summary.totalDamagedKg)} kg
                  </p>
                </div>

                <div className="rounded-[16px] border border-border bg-surface-subtle/55 p-5">
                  <p className="text-xs font-medium text-primary">
                    Laba Bersih Setelah Susut
                  </p>
                  <p
                    className={`mt-2 font-display text-2xl font-bold tabular-nums ${
                      summary.netProfitAfterDamage < 0
                        ? "text-danger"
                        : "text-primary"
                    }`}
                  >
                    {formatRupiah(summary.netProfitAfterDamage)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Laba Kotor dikurangi Kerugian Susut
                  </p>
                </div>
              </section>

              <section
                aria-label="Pecahan metode pembayaran"
                className="rounded-[20px] border border-border bg-surface p-5 sm:p-6"
              >
                <h2 className="font-display text-lg font-bold text-ink">
                  Pecahan Metode Pembayaran
                </h2>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {PAYMENT_METHOD_KEYS.map((method) => (
                    <div
                      key={method}
                      className="rounded-[12px] border border-border bg-canvas/45 p-4"
                    >
                      <dt className="text-xs font-medium text-ink-muted">
                        {getPaymentMethodLabel(method)}
                      </dt>
                      <dd className="mt-1 font-display text-lg font-bold text-ink tabular-nums">
                        {formatRupiah(breakdown[method] ?? 0)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              {report.dailyRows.length > 0 && (
                <SalesReportChart rows={report.dailyRows} />
              )}

              {report.dailyRows.length > 0 && (
                <section
                  aria-label="Tabel rincian harian"
                  className="rounded-[20px] border border-border bg-surface p-5 sm:p-6"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-ink">
                        Rincian Harian Periode Terpilih
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Menampilkan {report.dailyRows.length} hari yang memiliki
                        catatan transaksi atau susut.
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs font-semibold text-ink-muted">
                          <th className="py-3 pr-4">Tanggal</th>
                          <th className="px-3 py-3 text-right">Trx</th>
                          <th className="px-3 py-3 text-right">Terjual (kg)</th>
                          <th className="px-3 py-3 text-right">Omzet Kios</th>
                          <th className="px-3 py-3 text-right">Omzet Online</th>
                          <th className="px-3 py-3 text-right">Total Omzet</th>
                          <th className="px-3 py-3 text-right">HPP</th>
                          <th className="px-3 py-3 text-right">Susut</th>
                          <th className="py-3 pl-3 text-right">Laba Bersih</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {report.dailyRows.map((row) => (
                          <tr key={row.id} className="hover:bg-canvas/50">
                            <td className="py-3 pr-4 font-medium text-ink">
                              {formatIndonesianDate(row.periodKey)}
                            </td>
                            <td className="px-3 py-3 text-right text-ink">
                              {row.totalOrders}
                            </td>
                            <td className="px-3 py-3 text-right text-ink">
                              {formatKgNumber(row.totalKgSold)} kg
                            </td>
                            <td className="px-3 py-3 text-right text-ink">
                              {formatRupiah(row.kiosRevenue)}
                            </td>
                            <td className="px-3 py-3 text-right text-ink">
                              {formatRupiah(row.onlineRevenue)}
                            </td>
                            <td className="px-3 py-3 text-right font-semibold text-ink">
                              {formatRupiah(row.totalRevenue)}
                            </td>
                            <td className="px-3 py-3 text-right text-ink-muted">
                              {formatRupiah(row.totalCogs)}
                            </td>
                            <td className="px-3 py-3 text-right text-danger">
                              {row.totalDamageLoss > 0
                                ? `-${formatRupiah(row.totalDamageLoss)} (${formatKgNumber(row.totalDamagedKg)} kg)`
                                : "-"}
                            </td>
                            <td
                              className={`py-3 pl-3 text-right font-semibold ${
                                row.netProfitAfterDamage < 0
                                  ? "text-danger"
                                  : "text-primary"
                              }`}
                            >
                              {formatRupiah(row.netProfitAfterDamage)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ReportsPageRouter() {
  const { profile } = useAuth();
  if (!canViewFinancialReports(profile?.role)) {
    return <KaryawanShiftReport />;
  }
  return <FinancialReportsContent />;
}

export default function LaporanPage() {
  return (
    <DashboardShell allowedRoles={STAFF_ROLES}>
      <ReportsPageRouter />
    </DashboardShell>
  );
}
