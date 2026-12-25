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
            Ringkasan Operasional Toko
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
            <span>Buka Kasir Kios</span>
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
              Produk Utama (Telur Ayam Negeri)
            </p>
            {loading ? (
              <p className="mt-2 text-sm text-ink-dark-muted">
                Memuat stok real-time dari Firestore...
              </p>
            ) : error ? (
              <p role="alert" className="mt-2 text-sm text-warning-wash">
                {error}
              </p>
            ) : !product ? (
              <p className="mt-2 text-sm text-ink-dark-muted">
                Dokumen products/telur-ayam-negeri belum ditemukan. Buat data
                awal di Firebase Console sesuai SETUP_FIREBASE.md.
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
                Modal Terakhir (HPP/kg)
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

      <section aria-label="Akses cepat modul aktif" className="grid gap-4 md:grid-cols-2">
        <Link
          href="/dashboard/kasir"
          className="group flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-primary/40 hover:bg-surface-subtle/35"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-primary text-canvas">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Menu Kasir Kios (POS 1-Tap)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Catat penjualan eceran kg atau grosir peti dengan preset cepat,
              kalkulator kembalian tunai, dan terbitkan nota PDF atau WhatsApp.
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>Buka Kasir Kios</span>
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
              Antrean Pesanan &amp; Kartu Kurir
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Kelola pesanan online, buka Google Maps, hubungi pembeli 1-tap,
              terima COD di lapangan, ubah ongkir manual, dan Void khusus Admin
              atau Owner.
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>Buka Antrean Pesanan</span>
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
              Manajemen Stok Real-Time
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Catat stok masuk (kg/peti) beserta harga modal terakhir, catat
              telur pecah atau susut, dan pantau seluruh mutasi stok.
              {canSeePriceControls
                ? " Termasuk ubah harga jual dan stok opname."
                : " Harga jual terkunci untuk Owner dan Admin."}
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>Buka Manajemen Stok</span>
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
                ? "Laporan Penjualan, CSV & Log Sensitif"
                : "Ringkasan Shift Harian"}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {canSeeFinancialReports
                ? "Pantau omzet kios vs online, HPP, laba kotor, kerugian susut, laba bersih (Harian/Bulanan/Custom), export CSV, dan tab audit_logs."
                : "Pantau rekap omzet dan berat telur terjual pada shift hari ini sesuai kewenangan Karyawan."}
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <span>
              {canSeeFinancialReports ? "Buka Laporan & Audit" : "Buka Ringkasan Shift"}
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
                Daftar User &amp; Hak Akses
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Kelola status aktif/nonaktif dan role akun staff maupun pembeli.
                Setiap perubahan tercatat otomatis ke audit log.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              <span>Buka Daftar User</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        ) : (
          <div className="rounded-[20px] border border-border bg-surface p-6">
            <h2 className="font-display text-xl font-bold text-ink">
              Batas Kewenangan Karyawan
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-muted">
              <li>
                Dapat menjalankan Kasir Kios, memproses pesanan &amp; COD
                lapangan, melihat shift harian, serta mencatat stok masuk (+
                HPP) dan telur pecah.
              </li>
              <li>
                Tidak dapat mengubah harga jual, melakukan Void transaksi,
                melihat HPP/laba, opname stok manual, atau mengubah pengaturan
                toko.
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
                Pengaturan Toko, Ongkir &amp; Rekening/QRIS
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Atur tarif ongkir standar, syarat gratis ongkir, nomor rekening
                bank, gambar QRIS statis toko, serta identitas kontak WhatsApp.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              <span>Buka Pengaturan Toko</span>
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
