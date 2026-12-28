"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import { formatRupiah } from "@/lib/domain/pricing";
import {
  STAFF_ROLES,
  canEditProductPrices,
  canManageStoreSettings,
  canManageUsers,
  canViewFinancialReports,
  getRoleLabel,
} from "@/lib/domain/roles";
import {
  formatKgNumber,
  formatStockDisplay,
  isLowStock,
} from "@/lib/domain/stock";
import { subscribeMainProduct } from "@/lib/firebase/stock-service";
import type { Product } from "@/types/domain";

function DashboardOverviewContent() {
  const { profile } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeMainProduct(
      (nextProduct) => {
        setProduct(nextProduct);
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  const showUserManagement = canManageUsers(profile?.role);
  const canSeePriceControls = canEditProductPrices(profile?.role);
  const canSeeFinancialReports = canViewFinancialReports(profile?.role);
  const showStoreSettings = canManageStoreSettings(profile?.role);
  const lowStock = product
    ? isLowStock(product.stockInKg, product.minStockThresholdKg)
    : false;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
            Ringkasan Operasional
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Masuk sebagai{" "}
            <span className="font-semibold text-ink">
              {profile?.name || profile?.email}
            </span>{" "}
            ({profile ? getRoleLabel(profile.role) : ""})
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/dashboard/kasir"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Buka Kasir</span>
          </Link>
          <Link
            href="/dashboard/pesanan"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle"
          >
            <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Antrean Pesanan</span>
          </Link>
        </div>
      </section>

      <section
        aria-label="Status stok produk utama"
        className="rounded-[24px] bg-deep-dark p-6 text-canvas sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-dark-muted">
              Telur Ayam Negeri
            </p>
            {loading ? (
              <p className="mt-2 text-sm text-ink-dark-muted">
                Memuat informasi stok...
              </p>
            ) : error ? (
              <p role="alert" className="mt-2 text-sm text-warning-wash">
                {error}
              </p>
            ) : !product ? (
              <p className="mt-2 text-sm text-ink-dark-muted">
                Data produk utama belum tersedia.
              </p>
            ) : (
              <p className="mt-1.5 font-display text-[28px] font-bold leading-tight text-white tabular-nums sm:text-[36px]">
                {formatStockDisplay(product.stockInKg, product.crateWeightKg)}
              </p>
            )}
          </div>

          {product && !loading && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                product.stockInKg <= 0
                  ? "bg-red-100 text-danger"
                  : lowStock
                    ? "bg-warning-wash text-warning"
                    : "bg-surface-subtle text-primary"
              }`}
            >
              {lowStock || product.stockInKg <= 0 ? (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {product.stockInKg <= 0
                  ? "Stok Habis"
                  : lowStock
                    ? `Menipis (batas ${formatKgNumber(product.minStockThresholdKg)} kg)`
                    : "Stok Aman"}
              </span>
            </span>
          )}
        </div>

        {product && !loading && (
          <dl className="mt-6 grid gap-4 border-t border-white/12 pt-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-dark-muted">
                Harga Eceran (per kg)
              </dt>
              <dd className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                {formatRupiah(product.pricePerKg)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-dark-muted">
                Harga Grosir (1 peti = {product.crateWeightKg} kg)
              </dt>
              <dd className="mt-1 font-display text-xl font-bold text-accent tabular-nums">
                {formatRupiah(product.pricePerCrate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-dark-muted">
                Harga Modal Terakhir (per kg)
              </dt>
              <dd className="mt-1 font-display text-xl font-bold text-surface-subtle tabular-nums">
                {formatRupiah(product.latestCostPerKg)}
              </dd>
              <p className="mt-0.5 font-mono text-[11px] text-ink-dark-muted">
                Diperbarui {formatIndonesianDateTime(product.updatedAt)} WIB
              </p>
            </div>
          </dl>
        )}
      </section>

      <section aria-label="Akses cepat modul" className="grid gap-4 md:grid-cols-2">
        <Link
          href="/dashboard/kasir"
          className="group flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-primary/40 hover:bg-surface-subtle/35"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-primary text-canvas">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Kasir Kios
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Catat penjualan eceran maupun grosir, hitung kembalian tunai, dan
              terbitkan nota digital.
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>Buka Kasir</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>

        <Link
          href="/dashboard/pesanan"
          className="group flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-primary/40 hover:bg-surface-subtle/35"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-deep-dark text-canvas">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Antrean Pesanan
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Kelola pesanan masuk, lihat alamat pengantaran, hubungi pembeli,
              dan perbarui status pembayaran.
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>Lihat Pesanan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>

        <Link
          href="/dashboard/stok"
          className="group flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-primary/40 hover:bg-surface-subtle/35"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-accent text-deep-dark">
              <Boxes className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Manajemen Stok
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Catat stok masuk beserta harga modal, laporkan telur susut, dan
              pantau riwayat mutasi stok.
              {canSeePriceControls
                ? " Termasuk pengaturan harga jual dan stok opname."
                : ""}
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>Kelola Stok</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>

        <Link
          href="/dashboard/laporan"
          className="group flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-primary/40 hover:bg-surface-subtle/35"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-primary text-canvas">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              {canSeeFinancialReports
                ? "Laporan Keuangan"
                : "Ringkasan Penjualan Harian"}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {canSeeFinancialReports
                ? "Pantau omzet, harga pokok, laba kotor, kerugian susut, laba bersih, unduh CSV, dan riwayat aktivitas."
                : "Pantau rekap omzet dan berat telur terjual hari ini."}
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>
              {canSeeFinancialReports ? "Buka Laporan" : "Lihat Ringkasan"}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>

        {showUserManagement ? (
          <Link
            href="/dashboard/users"
            className="group flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-primary/40 hover:bg-surface-subtle/35"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-surface-subtle text-primary">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-ink">
                Kelola Pengguna
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Atur peran dan status aktif akun staf maupun pembeli.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              <span>Lihat Pengguna</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        ) : (
          <div className="rounded-[20px] border border-border bg-surface p-6">
            <h2 className="font-display text-xl font-bold text-ink">
              Hak Akses Karyawan
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-muted">
              <li>
                Dapat mengoperasikan kasir kios, memproses pesanan, melihat
                ringkasan penjualan harian, serta mencatat stok masuk dan telur
                susut.
              </li>
              <li>
                Pengaturan harga jual, pembatalan transaksi, laporan laba, stok
                opname, dan pengaturan toko dikelola oleh Owner dan Admin.
              </li>
            </ul>
          </div>
        )}

        {showStoreSettings && (
          <Link
            href="/dashboard/pengaturan"
            className="group flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-primary/40 hover:bg-surface-subtle/35"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-accent text-deep-dark">
                <Settings className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-ink">
                Pengaturan Toko
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Atur identitas kios, tarif ongkos kirim, nomor rekening bank,
                dan gambar QRIS toko.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              <span>Buka Pengaturan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <DashboardShell allowedRoles={STAFF_ROLES}>
      <DashboardOverviewContent />
    </DashboardShell>
  );
}
