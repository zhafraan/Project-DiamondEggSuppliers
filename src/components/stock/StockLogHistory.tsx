"use client";

import { useMemo, useState } from "react";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import { formatRupiah } from "@/lib/domain/pricing";
import { formatKgNumber } from "@/lib/domain/stock";
import type { StockLog, StockLogType } from "@/types/domain";

type FilterGroup = "ALL" | "IN" | "DAMAGED" | "SALE" | "ADJUSTMENT";

const FILTER_OPTIONS: { id: FilterGroup; label: string }[] = [
  { id: "ALL", label: "Semua" },
  { id: "IN", label: "Stok Masuk" },
  { id: "DAMAGED", label: "Pecah/Susut" },
  { id: "SALE", label: "Penjualan" },
  { id: "ADJUSTMENT", label: "Penyesuaian" },
];

function getLogTypeMeta(type: StockLogType): {
  label: string;
  badgeClass: string;
} {
  switch (type) {
    case "IN":
      return {
        label: "Stok Masuk",
        badgeClass: "bg-surface-subtle text-primary",
      };
    case "DAMAGED":
      return {
        label: "Pecah / Susut",
        badgeClass: "bg-red-50 text-danger",
      };
    case "OUT_SALE_KIOS":
      return {
        label: "Jual Kios",
        badgeClass: "bg-canvas text-ink",
      };
    case "OUT_SALE_ONLINE":
      return {
        label: "Jual Online",
        badgeClass: "bg-canvas text-ink",
      };
    case "ADJUSTMENT":
      return {
        label: "Penyesuaian",
        badgeClass: "bg-warning-wash text-warning",
      };
  }
}

interface StockLogHistoryProps {
  logs: StockLog[];
  loading: boolean;
  error: string | null;
}

export function StockLogHistory({
  logs,
  loading,
  error,
}: StockLogHistoryProps) {
  const [activeFilter, setActiveFilter] = useState<FilterGroup>("ALL");

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (activeFilter === "ALL") return true;
      if (activeFilter === "SALE") {
        return (
          entry.type === "OUT_SALE_KIOS" || entry.type === "OUT_SALE_ONLINE"
        );
      }
      return entry.type === activeFilter;
    });
  }, [logs, activeFilter]);

  return (
    <section
      aria-label="Riwayat mutasi stok"
      className="rounded-[24px] border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Riwayat Mutasi Stok
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Catatan permanen (append-only) seluruh stok masuk, susut, penjualan,
            dan opname.
          </p>
        </div>

        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter tipe mutasi stok"
        >
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setActiveFilter(option.id)}
              aria-pressed={activeFilter === option.id}
              className={`min-h-[44px] rounded-[8px] px-3 text-xs font-semibold transition-colors ${
                activeFilter === option.id
                  ? "bg-primary text-white"
                  : "border border-border bg-surface text-ink hover:bg-surface-subtle"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div role="status" className="py-10 text-center text-sm text-ink-muted">
          Memuat riwayat mutasi stok...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-danger/30 bg-red-50 p-4 text-sm text-danger"
        >
          <p className="font-semibold">Gagal memuat riwayat mutasi stok</p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      )}

      {!loading && !error && logs.length === 0 && (
        <div className="py-10 text-center">
          <p className="text-sm font-semibold text-ink">
            Belum ada riwayat mutasi stok
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Catat stok masuk atau telur pecah di formulir di atas untuk mulai
            merekam mutasi.
          </p>
        </div>
      )}

      {!loading && !error && logs.length > 0 && filteredLogs.length === 0 && (
        <div className="py-10 text-center">
          <p className="text-sm font-semibold text-ink">
            Tidak ada mutasi untuk kategori ini
          </p>
          <button
            type="button"
            onClick={() => setActiveFilter("ALL")}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            Tampilkan Semua Mutasi
          </button>
        </div>
      )}

      {!loading && !error && filteredLogs.length > 0 && (
        <>
          <ul className="mt-5 space-y-3 md:hidden">
            {filteredLogs.map((entry) => {
              const meta = getLogTypeMeta(entry.type);
              const isPositive = entry.changeKg > 0;
              return (
                <li
                  key={entry.id}
                  className="rounded-[16px] border border-border bg-canvas/35 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span
                      className={`font-display text-base font-bold tabular-nums ${
                        isPositive ? "text-primary" : "text-danger"
                      }`}
                    >
                      {isPositive ? "+" : ""}
                      {formatKgNumber(entry.changeKg)} kg
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-ink">{entry.note || "-"}</p>

                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                    <span>
                      Stok: {formatKgNumber(entry.stockBeforeKg)} ke{" "}
                      <strong className="text-ink">
                        {formatKgNumber(entry.stockAfterKg)} kg
                      </strong>
                    </span>
                    {entry.type === "IN" && entry.costPerKg !== undefined && (
                      <span>Modal: {formatRupiah(entry.costPerKg)}/kg</span>
                    )}
                    {entry.type === "DAMAGED" &&
                      entry.lossAmount !== undefined && (
                        <span className="font-semibold text-danger">
                          Rugi: {formatRupiah(entry.lossAmount)}
                        </span>
                      )}
                  </div>

                  <p className="mt-2 font-mono text-[11px] text-ink-muted">
                    {entry.actorName} · {formatIndonesianDateTime(entry.createdAt)}{" "}
                    WIB
                  </p>
                </li>
              );
            })}
          </ul>

          <div className="mt-5 hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-ink-muted">
                  <th className="py-3 pr-4">Waktu (WIB)</th>
                  <th className="py-3 pr-4">Tipe</th>
                  <th className="py-3 pr-4 text-right">Perubahan</th>
                  <th className="py-3 pr-4 text-right">Stok Akhir</th>
                  <th className="py-3 pr-4 text-right">HPP / Kerugian</th>
                  <th className="py-3 pr-4">Catatan</th>
                  <th className="py-3">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLogs.map((entry) => {
                  const meta = getLogTypeMeta(entry.type);
                  const isPositive = entry.changeKg > 0;
                  return (
                    <tr key={entry.id} className="align-top">
                      <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap text-ink-muted">
                        {formatIndonesianDateTime(entry.createdAt)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td
                        className={`py-3 pr-4 text-right font-semibold whitespace-nowrap tabular-nums ${
                          isPositive ? "text-primary" : "text-danger"
                        }`}
                      >
                        {isPositive ? "+" : ""}
                        {formatKgNumber(entry.changeKg)} kg
                        {entry.unitInput === "crate" && (
                          <span className="block text-[11px] font-normal text-ink-muted">
                            ({entry.quantityInput} peti)
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right whitespace-nowrap tabular-nums">
                        <span className="font-semibold text-ink">
                          {formatKgNumber(entry.stockAfterKg)} kg
                        </span>
                        <span className="block text-[11px] text-ink-muted">
                          dari {formatKgNumber(entry.stockBeforeKg)} kg
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right whitespace-nowrap tabular-nums">
                        {entry.type === "DAMAGED" &&
                        entry.lossAmount !== undefined ? (
                          <span className="font-semibold text-danger">
                            -{formatRupiah(entry.lossAmount)}
                          </span>
                        ) : entry.costPerKg !== undefined ? (
                          <span className="text-ink">
                            {formatRupiah(entry.costPerKg)}/kg
                          </span>
                        ) : (
                          <span className="text-ink-muted">-</span>
                        )}
                      </td>
                      <td className="max-w-xs py-3 pr-4 text-xs leading-relaxed text-ink">
                        {entry.note || "-"}
                      </td>
                      <td className="py-3 text-xs whitespace-nowrap text-ink-muted">
                        {entry.actorName}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
