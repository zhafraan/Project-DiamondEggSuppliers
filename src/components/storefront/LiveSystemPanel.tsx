"use client";

import { useEffect, useState } from "react";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import { formatRupiah } from "@/lib/domain/pricing";
import { formatStockDisplay, isLowStock } from "@/lib/domain/stock";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import { subscribeMainProduct } from "@/lib/firebase/stock-service";
import type { Product } from "@/types/domain";

interface LiveSystemPanelProps {
  initialClientReady: boolean;
}

export function LiveSystemPanel({ initialClientReady }: LiveSystemPanelProps) {
  const clientReady = initialClientReady || isFirebaseClientConfigured();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState<boolean>(clientReady);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clientReady) {
      return;
    }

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

    return () => {
      unsubscribe();
    };
  }, [clientReady]);

  if (!clientReady) {
    return (
      <div className="rounded-[24px] bg-deep-dark p-6 text-canvas sm:p-8 lg:col-span-5">
        <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-white">
          Status Sistem Saat Ini
        </h2>
        <p className="mt-1 text-sm text-ink-dark-muted">
          Pembacaan langsung konfigurasi proyek
        </p>

        <dl className="mt-6 divide-y divide-white/12">
          <div className="py-4 first:pt-0">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Firebase Client SDK
            </dt>
            <dd className="mt-2">
              <span className="inline-flex items-center rounded-full bg-warning-wash px-3 py-1 font-mono text-xs font-medium text-warning">
                MENUNGGU .env
              </span>
            </dd>
            <p className="mt-2 text-xs leading-relaxed text-ink-dark-muted">
              Isi variabel NEXT_PUBLIC_FIREBASE_* di .env untuk mengaktifkan
              stok live dan login Google/Staff.
            </p>
          </div>

          <div className="py-4">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Arsitektur
            </dt>
            <dd className="mt-1.5 font-mono text-sm font-medium text-surface-subtle">
              FULL CLIENT SDK (SPARK GRATIS)
            </dd>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-dark-muted">
              Transaksi stok atomik dan proteksi role berjalan via Client SDK
              dan Firestore Rules.
            </p>
          </div>

          <div className="pt-4">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Konversi &amp; Perangkat
            </dt>
            <dd className="mt-1.5 font-mono text-xs font-medium text-white">
              1 PETI = 10 KG · MOBILE, TABLET, DESKTOP
            </dd>
          </div>
        </dl>
      </div>
    );
  }

  const lowStock = product
    ? isLowStock(product.stockInKg, product.minStockThresholdKg)
    : false;
  const outOfStock = product ? product.stockInKg <= 0 : false;
  const canBuyCrate = product ? product.stockInKg >= product.crateWeightKg : false;

  return (
    <div className="rounded-[24px] bg-deep-dark p-6 text-canvas sm:p-8 lg:col-span-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-white">
            Stok Real-Time Kios
          </h2>
          <p className="mt-1 text-sm text-ink-dark-muted">
            Telur Ayam Negeri (sinkron langsung Firestore)
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full bg-surface-subtle px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
          LIVE
        </span>
      </div>

      {loading && (
        <div role="status" className="mt-6 space-y-3 py-4">
          <div className="h-7 w-48 animate-pulse rounded-[8px] bg-white/12" />
          <div className="h-4 w-full animate-pulse rounded-[8px] bg-white/10" />
          <p className="text-xs text-ink-dark-muted">
            Memuat data stok real-time dari Firestore...
          </p>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="mt-6 rounded-[16px] border border-accent/50 bg-warning-wash p-4 text-warning"
        >
          <p className="text-sm font-semibold">
            Tidak dapat membaca stok real-time
          </p>
          <p className="mt-1 text-xs leading-relaxed">{error}</p>
        </div>
      )}

      {!loading && !error && !product && (
        <div className="mt-6 rounded-[16px] border border-white/15 bg-white/5 p-4">
          <p className="text-sm font-semibold text-white">
            Dokumen produk belum dibuat di Firestore
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-dark-muted">
            Buat dokumen{" "}
            <code className="font-mono text-surface-subtle">
              products/telur-ayam-negeri
            </code>{" "}
            di Firebase Console sesuai SETUP_FIREBASE.md untuk menampilkan stok
            dan harga asli di sini.
          </p>
        </div>
      )}

      {!loading && !error && product && (
        <dl className="mt-6 divide-y divide-white/12">
          <div className="pb-4">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Ketersediaan Stok Saat Ini
            </dt>
            <dd className="mt-1.5 font-display text-2xl font-bold text-white tabular-nums">
              {formatStockDisplay(product.stockInKg, product.crateWeightKg)}
            </dd>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {outOfStock || !product.isAvailable ? (
                <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-danger">
                  {outOfStock ? "Stok Habis" : "Sementara Tutup"}
                </span>
              ) : lowStock ? (
                <span className="inline-flex rounded-full bg-warning-wash px-2.5 py-0.5 text-xs font-semibold text-warning">
                  Stok Menipis
                </span>
              ) : (
                <span className="inline-flex rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-primary">
                  Tersedia
                </span>
              )}
              {!canBuyCrate && product.stockInKg >= 0.5 && (
                <span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-deep-dark">
                  Hanya Eceran Kg
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4">
            <div>
              <dt className="text-xs font-medium text-ink-dark-muted">
                Harga Eceran (per kg)
              </dt>
              <dd className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                {formatRupiah(product.pricePerKg)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-dark-muted">
                Harga Grosir (1 peti = {product.crateWeightKg} kg)
              </dt>
              <dd className="mt-1 font-display text-xl font-bold text-accent tabular-nums">
                {formatRupiah(product.pricePerCrate)}
              </dd>
            </div>
          </div>

          <div className="pt-4">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Pembaruan Terakhir
            </dt>
            <dd className="mt-1 font-mono text-xs text-surface-subtle">
              {formatIndonesianDateTime(product.updatedAt)} WIB
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
