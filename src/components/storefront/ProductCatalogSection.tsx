"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatRupiah } from "@/lib/domain/pricing";
import {
  CRATE_WEIGHT_KG,
  getCatalogCardAvailability,
} from "@/lib/domain/stock";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import { subscribeMainProduct } from "@/lib/firebase/stock-service";
import type { Product } from "@/types/domain";

const DEFAULT_DISPLAY_PRICE_PER_KG = 28000;
const DEFAULT_DISPLAY_PRICE_PER_CRATE = 270000;

interface ProductCatalogSectionProps {
  initialClientReady: boolean;
}

export function ProductCatalogSection({
  initialClientReady,
}: ProductCatalogSectionProps) {
  const { isDemoMode } = useAuth();
  const clientReady =
    initialClientReady || isFirebaseClientConfigured() || isDemoMode;
  const [product, setProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (!clientReady) {
      return;
    }
    const unsubscribe = subscribeMainProduct(
      (nextProduct) => setProduct(nextProduct),
      () => {
        // Keep product cards visible even if live price cannot be fetched
      },
    );
    return () => unsubscribe();
  }, [clientReady, isDemoMode]);

  const activeProduct = clientReady ? product : null;
  const crateWeightKg = activeProduct?.crateWeightKg ?? CRATE_WEIGHT_KG;
  const displayPricePerKg =
    activeProduct?.pricePerKg ?? DEFAULT_DISPLAY_PRICE_PER_KG;
  const displayPricePerCrate =
    activeProduct?.pricePerCrate ?? DEFAULT_DISPLAY_PRICE_PER_CRATE;
  const cratePerKgEquivalent = Math.round(displayPricePerCrate / crateWeightKg);

  const {
    canBuyRetail,
    canBuyCrate,
    retailUnavailableLabel,
    crateUnavailableLabel,
  } = getCatalogCardAvailability(activeProduct, crateWeightKg);

  return (
    <section
      id="produk"
      aria-labelledby="heading-produk"
      className="mx-auto flex max-w-[1120px] scroll-mt-[62px] flex-col justify-center px-4 py-8 sm:scroll-mt-[70px] sm:px-6 sm:py-8 lg:min-h-[calc(100dvh-73px)] lg:pt-5 lg:pb-8"
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="heading-produk"
          className="font-display text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[34px]"
        >
          Pilihan Produk
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
          Beli eceran untuk kebutuhan rumah tangga, atau grosir per peti untuk
          usaha Anda.
        </p>
      </div>

      <div className="mt-5 grid gap-6 md:grid-cols-2">
        {/* Produk 1: Eceran per Kilogram */}
        <article className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-surface shadow-[0_6px_24px_rgba(0,64,36,0.04)]">
          <div className="relative h-[185px] w-full overflow-hidden bg-canvas sm:h-[200px]">
            <Image
              src="/images/produk-telur-eceran.jpg"
              alt="Telur ayam negeri cokelat segar pilihan kemasan eceran di atas tray telur"
              width={1152}
              height={864}
              sizes="(max-width: 767px) 100vw, (max-width: 1120px) 50vw, 536px"
              className="h-full w-full object-cover object-center"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
            <div>
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="font-display text-[30px] font-bold leading-none tracking-[-0.02em] text-primary tabular-nums sm:text-[34px]">
                  1 kg
                </span>
                <span className="text-sm text-ink-muted">
                  pembelian minimum
                </span>
              </p>

              <h3 className="mt-2.5 font-display text-lg font-bold leading-snug text-ink sm:text-[19px]">
                Telur Ayam Negeri Eceran
              </h3>

              <p className="mt-1 flex flex-wrap items-baseline gap-1.5">
                <span className="font-display text-xl font-bold text-ink tabular-nums">
                  {formatRupiah(displayPricePerKg)}
                </span>
                <span className="text-xs text-ink-muted sm:text-sm">
                  per kg
                </span>
              </p>

              <ul className="mt-4 space-y-2 border-t border-border/80 pt-4 text-xs leading-relaxed text-ink sm:text-[13.5px]">
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Telur segar pilihan harian dengan cangkang bersih, tebal,
                    dan utuh
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Kemasan menggunakan tray yang aman dibawa
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Cocok untuk sajian keluarga sehari-hari maupun bahan aneka
                    kue
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-5">
              {canBuyRetail ? (
                <Link
                  href="/pesan?unit=kg&qty=1"
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-[10px] border-[1.5px] border-primary bg-surface px-5 text-sm font-semibold text-primary transition-colors hover:bg-surface-subtle"
                >
                  Pesan Eceran
                </Link>
              ) : (
                <span className="inline-flex min-h-[46px] w-full items-center justify-center rounded-[10px] border border-border bg-canvas px-4 text-xs font-semibold text-ink-muted">
                  {retailUnavailableLabel}
                </span>
              )}
            </div>
          </div>
        </article>

        {/* Produk 2: Grosir per Peti 10 Kg */}
        <article className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-surface shadow-[0_6px_24px_rgba(0,64,36,0.04)]">
          <div className="relative h-[185px] w-full overflow-hidden bg-canvas sm:h-[200px]">
            <Image
              src="/images/produk-telur-peti.jpg"
              alt="Telur ayam negeri grosir tersusun berlapis tray di dalam peti kayu"
              width={1152}
              height={864}
              sizes="(max-width: 767px) 100vw, (max-width: 1120px) 50vw, 536px"
              className="h-full w-full object-cover object-center"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
            <div>
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="font-display text-[30px] font-bold leading-none tracking-[-0.02em] text-primary tabular-nums sm:text-[34px]">
                  {crateWeightKg} kg
                </span>
                <span className="text-sm text-ink-muted">per peti</span>
              </p>

              <h3 className="mt-2.5 font-display text-lg font-bold leading-snug text-ink sm:text-[19px]">
                Telur Ayam Negeri Grosir
              </h3>

              <p className="mt-1 flex flex-wrap items-baseline gap-1.5">
                <span className="font-display text-xl font-bold text-ink tabular-nums">
                  {formatRupiah(displayPricePerCrate)}
                </span>
                <span className="text-xs text-ink-muted tabular-nums sm:text-sm">
                  per peti ({formatRupiah(cratePerKgEquivalent)} per kg)
                </span>
              </p>

              <ul className="mt-4 space-y-2 border-t border-border/80 pt-4 text-xs leading-relaxed text-ink sm:text-[13.5px]">
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Lebih ekonomis per kg untuk kebutuhan usaha Anda</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Dikirim dalam peti kayu berlapis sekam padi agar tetap aman
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Disortir sebelum melakukan pengiriman</span>
                </li>
              </ul>
            </div>

            <div className="mt-5">
              {canBuyCrate ? (
                <Link
                  href="/pesan?unit=crate&qty=1"
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-[10px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover"
                >
                  Pesan Grosir
                </Link>
              ) : (
                <span className="inline-flex min-h-[46px] w-full items-center justify-center rounded-[10px] border border-border bg-canvas px-4 text-xs font-semibold text-ink-muted">
                  {crateUnavailableLabel}
                </span>
              )}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
