"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import { formatRupiah } from "@/lib/domain/pricing";
import {
  MIN_KG_PURCHASE,
  formatStockDisplay,
  isLowStock,
} from "@/lib/domain/stock";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import { subscribeMainProduct } from "@/lib/firebase/stock-service";
import type { Product } from "@/types/domain";

interface LiveSystemPanelProps {
  initialClientReady: boolean;
}

export function LiveSystemPanel({ initialClientReady }: LiveSystemPanelProps) {
  const { isDemoMode } = useAuth();
  const clientReady =
    initialClientReady || isFirebaseClientConfigured() || isDemoMode;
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
  }, [clientReady, isDemoMode]);

  if (!clientReady) {
    return (
      <div className="rounded-[24px] bg-deep-dark p-6 text-canvas sm:p-8 lg:col-span-5">
        <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-white">
          Informasi Layanan Kios
        </h2>
        <p className="mt-1 text-sm text-ink-dark-muted">
          Telur Ayam Negeri Segar
        </p>

        <dl className="mt-6 divide-y divide-white/12">
          <div className="py-4 first:pt-0">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Pilihan Satuan
            </dt>
            <dd className="mt-1.5 font-display text-base font-bold text-white">
              Eceran (Kg) dan Grosir (Peti 10 Kg)
            </dd>
            <p className="mt-1 text-xs leading-relaxed text-ink-dark-muted">
              Pembelian eceran dimulai dari 1 kg dan grosir dengan standar
              1 peti berisi 10 kg.
            </p>
          </div>

          <div className="py-4">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Pengambilan dan Pengantaran
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-surface-subtle">
              Ambil di Kios atau Antar ke Alamat
            </dd>
            <p className="mt-1 text-xs leading-relaxed text-ink-dark-muted">
              Mendukung pembayaran tunai, COD, transfer bank, dan QRIS toko.
            </p>
          </div>

          <div className="pt-4">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-accent px-4 text-sm font-semibold text-deep-dark transition-colors hover:bg-accent/90"
            >
              Masuk untuk Melihat Stok
            </Link>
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
            Stok Kios Terkini
          </h2>
          <p className="mt-1 text-sm text-ink-dark-muted">Telur Ayam Negeri</p>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full bg-surface-subtle px-2.5 py-1 text-xs font-semibold text-primary">
          Aktif
        </span>
      </div>

      {loading && (
        <div role="status" className="mt-6 space-y-3 py-4">
          <div className="h-7 w-48 animate-pulse rounded-[8px] bg-white/12" />
          <div className="h-4 w-full animate-pulse rounded-[8px] bg-white/10" />
          <p className="text-xs text-ink-dark-muted">
            Memuat informasi stok...
          </p>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="mt-6 rounded-[16px] border border-accent/50 bg-warning-wash p-4 text-warning"
        >
          <p className="text-sm font-semibold">
            Informasi stok belum dapat dimuat
          </p>
          <p className="mt-1 text-xs leading-relaxed">{error}</p>
        </div>
      )}

      {!loading && !error && !product && (
        <div className="mt-6 rounded-[16px] border border-white/15 bg-white/5 p-4">
          <p className="text-sm font-semibold text-white">
            Informasi stok sedang diperbarui
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-dark-muted">
            Silakan masuk untuk melihat ketersediaan stok terkini dan melakukan
            pemesanan.
          </p>
          <Link
            href="/login"
            className="mt-3.5 inline-flex min-h-[44px] items-center rounded-[8px] bg-accent px-4 text-xs font-semibold text-deep-dark transition-colors hover:bg-accent/90"
          >
            Masuk
          </Link>
        </div>
      )}

      {!loading && !error && product && (
        <dl className="mt-6 divide-y divide-white/12">
          <div className="pb-4">
            <dt className="text-xs font-medium text-ink-dark-muted">
              Stok Tersedia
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
              {!canBuyCrate && product.stockInKg >= MIN_KG_PURCHASE && (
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
