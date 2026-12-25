"use client";

import { useEffect, useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { formatIndonesianDate, getPeriodKeys } from "@/lib/domain/date";
import { getPaymentMethodLabel } from "@/lib/domain/orders";
import { formatRupiah } from "@/lib/domain/pricing";
import {
  PAYMENT_METHOD_KEYS,
  buildShiftSummaryFromOrders,
} from "@/lib/domain/reports";
import { CRATE_WEIGHT_KG, formatStockDisplay } from "@/lib/domain/stock";
import { subscribeOrdersForWibDate } from "@/lib/firebase/order-service";
import type { Order } from "@/types/domain";

export function KaryawanShiftReport() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const todayKey = useMemo(() => getPeriodKeys(new Date()).dailyKey, []);

  useEffect(() => {
    const unsubscribe = subscribeOrdersForWibDate(
      todayKey,
      (nextOrders) => {
        setOrders(nextOrders);
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, [todayKey]);

  const shiftSummary = useMemo(
    () => buildShiftSummaryFromOrders(orders, todayKey),
    [orders, todayKey],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
          Ringkasan Shift Harian
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Rekap omzet dan berat telur terjual untuk tanggal{" "}
          <span className="font-semibold text-ink">
            {formatIndonesianDate(todayKey)}
          </span>{" "}
          (WIB).
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-[16px] border border-border bg-surface-subtle/60 p-4 text-xs text-ink">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="leading-relaxed">
          Sesuai kontrol akses Karyawan, halaman ini hanya menampilkan omzet
          dan berat terjual hari ini. Rincian HPP, laba kotor, kerugian susut,
          export CSV, dan log sensitif hanya dapat diakses oleh Owner dan Admin.
        </p>
      </div>

      {loading && (
        <div
          role="status"
          className="rounded-[20px] border border-border bg-surface p-10 text-center text-sm text-ink-muted"
        >
          Memuat transaksi shift hari ini...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-[20px] border border-danger/30 bg-red-50 p-5 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {!loading && !error && (
        <>
          <section className="rounded-[24px] bg-deep-dark p-6 text-canvas sm:p-8">
            <p className="text-xs font-medium text-ink-dark-muted">
              Total Omzet Lunas Hari Ini ({shiftSummary.totalOrders} transaksi)
            </p>
            <p className="mt-1.5 font-display text-[32px] font-bold leading-tight text-white tabular-nums sm:text-[40px]">
              {formatRupiah(shiftSummary.totalRevenue)}
            </p>

            <dl className="mt-6 grid gap-4 border-t border-white/12 pt-5 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-dark-muted">Omzet Kasir Kios</dt>
                <dd className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                  {formatRupiah(shiftSummary.kiosRevenue)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-dark-muted">Omzet Online Lunas</dt>
                <dd className="mt-1 font-display text-xl font-bold text-accent tabular-nums">
                  {formatRupiah(shiftSummary.onlineRevenue)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-dark-muted">
                  Total Berat Terjual
                </dt>
                <dd className="mt-1 font-display text-xl font-bold text-surface-subtle tabular-nums">
                  {formatStockDisplay(
                    shiftSummary.totalKgSold,
                    CRATE_WEIGHT_KG,
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-ink">
              Rincian Metode Pembayaran Hari Ini
            </h2>
            {shiftSummary.totalOrders === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">
                Belum ada transaksi lunas yang tercatat hari ini.
              </p>
            ) : (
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
                      {formatRupiah(
                        shiftSummary.breakdownByPaymentMethod[method] ?? 0,
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        </>
      )}
    </div>
  );
}
