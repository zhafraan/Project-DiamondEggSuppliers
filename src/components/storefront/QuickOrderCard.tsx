"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  MessageCircle,
  ShoppingBag,
  Store,
  Truck,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  POS_CRATE_PRESETS,
  POS_KG_PRESETS,
  buildQuickOrderWhatsappMessage,
} from "@/lib/domain/orders";
import { buildWhatsappUrl, isValidIndonesianPhone } from "@/lib/domain/phone";
import { calculateDeliveryFee, calculateItemSubtotal, formatRupiah } from "@/lib/domain/pricing";
import {
  CRATE_WEIGHT_KG,
  MIN_KG_PURCHASE,
  canPurchaseUnit,
  formatKgNumber,
  formatStockDisplay,
  parseDecimalInput,
  parseWholeNumberInput,
} from "@/lib/domain/stock";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import { subscribeStoreSettings } from "@/lib/firebase/settings-service";
import { subscribeMainProduct } from "@/lib/firebase/stock-service";
import type { Product, StoreSettings, UnitType } from "@/types/domain";

interface QuickOrderCardProps {
  initialClientReady: boolean;
}

export function QuickOrderCard({ initialClientReady }: QuickOrderCardProps) {
  const { isDemoMode } = useAuth();
  const clientReady =
    initialClientReady || isFirebaseClientConfigured() || isDemoMode;
  const [product, setProduct] = useState<Product | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null,
  );
  const [loading, setLoading] = useState<boolean>(clientReady);
  const [error, setError] = useState<string | null>(null);

  const [unitType, setUnitType] = useState<UnitType>("kg");
  const [qtyInput, setQtyInput] = useState<string>("1");
  const [deliveryMethod, setDeliveryMethod] = useState<"pickup" | "delivery">(
    "pickup",
  );

  useEffect(() => {
    if (!clientReady) {
      return;
    }

    const unsubProduct = subscribeMainProduct(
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

    const unsubSettings = subscribeStoreSettings(
      (nextSettings) => {
        setStoreSettings(nextSettings);
      },
      () => {
        // Fallback tanpa error keras jika settings/store_config belum ada
      },
    );

    return () => {
      unsubProduct();
      unsubSettings();
    };
  }, [clientReady, isDemoMode]);

  const crateWeightKg = product?.crateWeightKg ?? CRATE_WEIGHT_KG;
  const canBuyCrate = Boolean(product && product.stockInKg >= crateWeightKg);
  const effectiveUnitType: UnitType =
    unitType === "crate" && !canBuyCrate ? "kg" : unitType;

  const parsedQty = useMemo(() => {
    return effectiveUnitType === "crate"
      ? parseWholeNumberInput(qtyInput)
      : parseDecimalInput(qtyInput);
  }, [effectiveUnitType, qtyInput]);

  const eligibility = useMemo(() => {
    if (!product) {
      return { ok: false, requiredKg: 0, reason: "" };
    }
    if (!product.isAvailable) {
      return {
        ok: false,
        requiredKg: 0,
        reason: "Pemesanan sedang ditutup sementara.",
      };
    }
    if (parsedQty === null) {
      return {
        ok: false,
        requiredKg: 0,
        reason:
          effectiveUnitType === "crate"
            ? "Masukkan jumlah peti minimal 1 (bilangan bulat)."
            : `Minimal pembelian eceran adalah ${MIN_KG_PURCHASE} kg.`,
      };
    }
    return canPurchaseUnit(
      product.stockInKg,
      effectiveUnitType,
      parsedQty,
      crateWeightKg,
    );
  }, [product, parsedQty, effectiveUnitType, crateWeightKg]);

  const pricing = useMemo(() => {
    if (!product || parsedQty === null || !eligibility.ok) {
      return null;
    }
    try {
      return calculateItemSubtotal({
        unitType: effectiveUnitType,
        quantity: parsedQty,
        pricePerKg: product.pricePerKg,
        pricePerCrate: product.pricePerCrate,
        crateWeightKg,
        costPerKg: product.latestCostPerKg,
      });
    } catch {
      return null;
    }
  }, [product, parsedQty, eligibility.ok, effectiveUnitType, crateWeightKg]);

  const estimatedDeliveryFee = useMemo(() => {
    if (!pricing) return 0;
    return calculateDeliveryFee({
      deliveryMethod,
      totalWeightKg: pricing.weightKg,
      defaultDeliveryFee: storeSettings?.defaultDeliveryFee ?? 0,
      freeDeliveryMinKg: storeSettings?.freeDeliveryMinKg ?? 0,
    });
  }, [pricing, deliveryMethod, storeSettings]);

  const storeWa = storeSettings?.storeWhatsapp?.trim() || "";
  const hasValidStoreWa = Boolean(storeWa && isValidIndonesianPhone(storeWa));

  const quickWaUrl = useMemo(() => {
    if (!hasValidStoreWa || !product || !pricing || parsedQty === null) {
      return null;
    }
    const msg = buildQuickOrderWhatsappMessage({
      storeName: storeSettings?.storeName || "Diamond Egg Suppliers",
      productName: product.name,
      unitType: effectiveUnitType,
      quantity: parsedQty,
      weightKg: pricing.weightKg,
      estimatedSubtotal: pricing.subtotal,
      deliveryMethod,
      crateWeightKg,
    });
    return buildWhatsappUrl(storeWa, msg);
  }, [
    hasValidStoreWa,
    product,
    pricing,
    parsedQty,
    storeSettings,
    effectiveUnitType,
    deliveryMethod,
    crateWeightKg,
    storeWa,
  ]);

  const checkoutHref = `/pesan?unit=${effectiveUnitType}&qty=${encodeURIComponent(
    parsedQty !== null ? String(parsedQty) : "1",
  )}&delivery=${deliveryMethod}`;

  if (!clientReady) {
    return null;
  }

  return (
    <section
      id="pesan-cepat"
      aria-label="Kalkulator dan pemesanan telur ayam negeri"
      className="mx-auto max-w-[1200px] px-4 pb-14 sm:px-6 sm:pb-20"
    >
      <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 className="font-display text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[30px]">
              Kalkulator dan Pemesanan Cepat
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              Hitung estimasi belanja eceran per kg atau grosir per peti (1 peti
              = {crateWeightKg} kg), lalu pesan melalui aplikasi atau WhatsApp.
            </p>
          </div>

          {product && !loading && (
            <div className="rounded-[12px] bg-surface-subtle px-4 py-2.5 text-right">
              <p className="text-[11px] font-semibold text-primary">
                Stok Tersedia
              </p>
              <p className="font-display text-base font-bold text-ink tabular-nums">
                {formatStockDisplay(product.stockInKg, product.crateWeightKg)}
              </p>
            </div>
          )}
        </div>

        {loading && (
          <div role="status" className="py-8 text-center text-sm text-ink-muted">
            Memuat daftar harga...
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-5 rounded-[14px] border border-danger/30 bg-red-50 p-4 text-sm text-danger"
          >
            {error}
          </div>
        )}

        {!loading && !error && !product && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-canvas p-5 text-sm text-ink-muted">
            <p>
              Kalkulator harga akan tampil setelah data stok tersedia.
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-[8px] bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Masuk
            </Link>
          </div>
        )}

        {!loading && !error && product && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setUnitType("kg");
                    setQtyInput("1");
                  }}
                  aria-pressed={effectiveUnitType === "kg"}
                  className={`min-h-[56px] rounded-[12px] border px-4 py-3 text-left transition-colors ${
                    effectiveUnitType === "kg"
                      ? "border-primary bg-surface-subtle text-primary"
                      : "border-border bg-surface text-ink hover:bg-canvas"
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Eceran per Kg
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold tabular-nums">
                    {formatRupiah(product.pricePerKg)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!canBuyCrate) return;
                    setUnitType("crate");
                    setQtyInput("1");
                  }}
                  disabled={!canBuyCrate}
                  aria-pressed={effectiveUnitType === "crate"}
                  className={`min-h-[56px] rounded-[12px] border px-4 py-3 text-left transition-colors disabled:opacity-50 ${
                    effectiveUnitType === "crate"
                      ? "border-primary bg-surface-subtle text-primary"
                      : "border-border bg-surface text-ink hover:bg-canvas"
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Grosir per Peti ({crateWeightKg} kg)
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold tabular-nums">
                    {formatRupiah(product.pricePerCrate)}
                  </span>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="storefront-qty"
                    className="block text-xs font-semibold text-ink"
                  >
                    Jumlah ({effectiveUnitType === "crate" ? "Peti" : "Kg"})
                  </label>
                  <input
                    id="storefront-qty"
                    type="text"
                    inputMode={
                      effectiveUnitType === "crate" ? "numeric" : "decimal"
                    }
                    value={qtyInput}
                    onChange={(event) => setQtyInput(event.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-display text-base font-bold text-ink tabular-nums"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(effectiveUnitType === "crate"
                      ? POS_CRATE_PRESETS
                      : POS_KG_PRESETS
                    ).map((val) => {
                      const reqKg =
                        effectiveUnitType === "crate"
                          ? val * crateWeightKg
                          : val;
                      return (
                        <button
                          key={val}
                          type="button"
                          disabled={product.stockInKg < reqKg}
                          onClick={() =>
                            setQtyInput(String(val).replace(".", ","))
                          }
                          className="min-h-[44px] rounded-[8px] border border-border bg-canvas px-3 text-xs font-semibold text-ink tabular-nums transition-colors hover:bg-surface-subtle disabled:opacity-40"
                        >
                          {formatKgNumber(val)}{" "}
                          {effectiveUnitType === "crate" ? "peti" : "kg"}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-ink">
                    Metode Pengambilan
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod("pickup")}
                      aria-pressed={deliveryMethod === "pickup"}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border px-3 text-xs font-semibold transition-colors ${
                        deliveryMethod === "pickup"
                          ? "border-primary bg-surface-subtle text-primary"
                          : "border-border bg-surface text-ink hover:bg-canvas"
                      }`}
                    >
                      <Store className="h-4 w-4" aria-hidden="true" />
                      <span>Ambil di Kios</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod("delivery")}
                      aria-pressed={deliveryMethod === "delivery"}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border px-3 text-xs font-semibold transition-colors ${
                        deliveryMethod === "delivery"
                          ? "border-primary bg-surface-subtle text-primary"
                          : "border-border bg-surface text-ink hover:bg-canvas"
                      }`}
                    >
                      <Truck className="h-4 w-4" aria-hidden="true" />
                      <span>Antar ke Alamat</span>
                    </button>
                  </div>
                  {deliveryMethod === "delivery" &&
                    (storeSettings?.freeDeliveryMinKg ?? 0) > 0 && (
                      <p className="mt-2 text-xs text-primary">
                        Gratis ongkos kirim untuk pembelian minimal{" "}
                        {formatKgNumber(storeSettings?.freeDeliveryMinKg ?? 0)}{" "}
                        kg.
                      </p>
                    )}
                </div>
              </div>

              {!eligibility.ok && eligibility.reason && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[10px] bg-warning-wash px-3.5 py-2.5 text-xs font-medium text-warning"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{eligibility.reason}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between rounded-[20px] bg-canvas p-5 lg:col-span-5">
              <div>
                <p className="text-xs font-semibold text-ink-muted">
                  Ringkasan Estimasi
                </p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-ink-muted">Berat Total</dt>
                    <dd className="font-semibold text-ink tabular-nums">
                      {pricing ? `${formatKgNumber(pricing.weightKg)} kg` : "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-ink-muted">Subtotal</dt>
                    <dd className="font-semibold text-ink tabular-nums">
                      {pricing ? formatRupiah(pricing.subtotal) : "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-ink-muted">Estimasi Ongkos Kirim</dt>
                    <dd className="font-semibold text-ink tabular-nums">
                      {deliveryMethod === "pickup"
                        ? "Rp 0"
                        : estimatedDeliveryFee === 0
                          ? "Gratis"
                          : formatRupiah(estimatedDeliveryFee)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex items-baseline justify-between border-t border-border pt-3">
                  <span className="text-sm font-semibold text-ink">
                    Estimasi Total
                  </span>
                  <span className="font-display text-2xl font-bold text-primary tabular-nums">
                    {pricing
                      ? formatRupiah(pricing.subtotal + estimatedDeliveryFee)
                      : "-"}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <Link
                  href={checkoutHref}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>Pesan di Aplikasi</span>
                </Link>

                {quickWaUrl ? (
                  <a
                    href={quickWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[8px] bg-accent px-5 text-sm font-semibold text-deep-dark shadow-[var(--shadow-control)] transition-colors hover:bg-accent/90"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Pesan melalui WhatsApp</span>
                  </a>
                ) : (
                  <p className="rounded-[10px] border border-border bg-surface px-3 py-2 text-center text-xs text-ink-muted">
                    {hasValidStoreWa
                      ? "Pilih jumlah yang sesuai untuk memesan melalui WhatsApp."
                      : "Layanan pemesanan WhatsApp belum tersedia."}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
