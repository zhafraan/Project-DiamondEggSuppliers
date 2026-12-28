"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  LogIn,
  QrCode,
  Store,
  Truck,
} from "lucide-react";
import { BottomNav } from "@/components/layout/BottomNav";
import { TransferInstructionCard } from "@/components/orders/TransferInstructionCard";
import { useAuth } from "@/components/providers/AuthProvider";
import { HeaderAuthActions } from "@/components/storefront/HeaderAuthActions";
import {
  POS_CRATE_PRESETS,
  POS_KG_PRESETS,
  getDeliveryMethodLabel,
  getPaymentMethodLabel,
} from "@/lib/domain/orders";
import {
  calculateDeliveryFee,
  calculateItemSubtotal,
  formatRupiah,
} from "@/lib/domain/pricing";
import { canPlaceOnlineOrder } from "@/lib/domain/roles";
import {
  CRATE_WEIGHT_KG,
  MIN_KG_PURCHASE,
  canPurchaseUnit,
  formatKgNumber,
  formatStockDisplay,
  parseDecimalInput,
  parseWholeNumberInput,
} from "@/lib/domain/stock";
import {
  createOnlineOrder,
  type CreateOnlineOrderResult,
} from "@/lib/firebase/order-service";
import { subscribeStoreSettings } from "@/lib/firebase/settings-service";
import { subscribeMainProduct } from "@/lib/firebase/stock-service";
import type { Product, StoreSettings, UnitType } from "@/types/domain";

type OnlinePaymentMethod = "cod" | "transfer" | "qris_store";
type OnlineDeliveryMethod = "pickup" | "delivery";

function OnlineCheckoutInner() {
  const searchParams = useSearchParams();
  const {
    firebaseUser,
    profile,
    loading: authLoading,
    isConfigured,
    isDemoMode,
  } = useAuth();
  const canUseBackend = isConfigured || isDemoMode;
  const isAuthenticated = Boolean(profile && (firebaseUser || isDemoMode));

  const initialUnit: UnitType =
    searchParams.get("unit") === "crate" ? "crate" : "kg";
  const initialQty = searchParams.get("qty") || "1";
  const initialDelivery: OnlineDeliveryMethod =
    searchParams.get("delivery") === "delivery" ? "delivery" : "pickup";

  const [product, setProduct] = useState<Product | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null,
  );
  const [loadingProduct, setLoadingProduct] = useState(canUseBackend);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [unitType, setUnitType] = useState<UnitType>(initialUnit);
  const [qtyInput, setQtyInput] = useState<string>(initialQty);
  const [deliveryMethod, setDeliveryMethod] =
    useState<OnlineDeliveryMethod>(initialDelivery);
  const [paymentMethod, setPaymentMethod] =
    useState<OnlinePaymentMethod>("cod");

  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [notes, setNotes] = useState("");
  const [recipientPhoneDraft, setRecipientPhoneDraft] = useState<string | null>(
    null,
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] =
    useState<CreateOnlineOrderResult | null>(null);

  useEffect(() => {
    if (!canUseBackend) {
      return;
    }

    const unsubProduct = subscribeMainProduct(
      (nextProduct) => {
        setProduct(nextProduct);
        setLoadError(null);
        setLoadingProduct(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoadingProduct(false);
      },
    );

    const unsubSettings = subscribeStoreSettings(
      (nextSettings) => {
        setStoreSettings(nextSettings);
      },
      () => {
        // Pengaturan toko opsional bila belum dibuat
      },
    );

    return () => {
      unsubProduct();
      unsubSettings();
    };
  }, [canUseBackend]);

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
      return { ok: false, requiredKg: 0, reason: "Produk belum tersedia." };
    }
    if (!product.isAvailable) {
      return {
        ok: false,
        requiredKg: 0,
        reason: "Pemesanan online sedang ditutup sementara oleh toko.",
      };
    }
    if (parsedQty === null) {
      return {
        ok: false,
        requiredKg: 0,
        reason:
          effectiveUnitType === "crate"
            ? "Masukkan jumlah peti berupa bilangan bulat minimal 1."
            : `Minimal pembelian adalah ${MIN_KG_PURCHASE} kg.`,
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

  const deliveryFee = useMemo(() => {
    if (!pricing) return 0;
    return calculateDeliveryFee({
      deliveryMethod,
      totalWeightKg: pricing.weightKg,
      defaultDeliveryFee: storeSettings?.defaultDeliveryFee ?? 0,
      freeDeliveryMinKg: storeSettings?.freeDeliveryMinKg ?? 0,
    });
  }, [pricing, deliveryMethod, storeSettings]);

  const grandTotal = (pricing?.subtotal ?? 0) + deliveryFee;
  const effectiveRecipientPhone = recipientPhoneDraft ?? profile?.phone ?? "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !product || parsedQty === null || !pricing) {
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const result = await createOnlineOrder({
        actor: {
          id: profile.id,
          name: profile.name || profile.email,
          phone: profile.phone,
          role: profile.role,
        },
        unitType: effectiveUnitType,
        quantity: parsedQty,
        deliveryMethod,
        paymentMethod,
        customerName: profile.name || profile.email,
        customerPhone: profile.phone,
        address: deliveryMethod === "delivery" ? address : undefined,
        landmark: deliveryMethod === "delivery" ? landmark : undefined,
        notes: deliveryMethod === "delivery" ? notes : undefined,
        recipientPhone:
          deliveryMethod === "delivery" ? effectiveRecipientPhone : undefined,
      });
      setCreatedResult(result);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Gagal membuat pesanan online. Silakan coba lagi.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit = Boolean(pricing && eligibility.ok && !submitting);

  if (!canUseBackend) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-ink">
            Masuk untuk Melanjutkan Pemesanan
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Silakan masuk terlebih dahulu melalui halaman Masuk untuk
            melanjutkan pemesanan telur.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Masuk
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div
        role="status"
        className="mx-auto flex max-w-lg flex-col items-center py-16 text-center"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
        <p className="mt-4 text-sm font-medium text-ink">
          Memeriksa akun Anda...
        </p>
      </div>
    );
  }

  if (!isAuthenticated || !profile) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-surface-subtle text-primary">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Masuk untuk Memesan
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Masuk terlebih dahulu agar status pengantaran dan nota digital Anda
            tersimpan rapi.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Masuk
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile.isActive) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-[24px] border border-danger/30 bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-red-50 text-danger">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Akun Nonaktif
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Akun Anda sedang tidak aktif. Silakan hubungi pengelola toko untuk
            bantuan.
          </p>
        </div>
      </div>
    );
  }

  if (!canPlaceOnlineOrder(profile.role)) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-ink">
            Gunakan Menu Kasir Kios
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Akun Karyawan mencatat transaksi penjualan melalui menu Kasir Kios.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/dashboard/kasir"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Buka Kasir Kios
            </Link>
            <Link
              href="/dashboard/pesanan"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              Antrean Pesanan
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile.phoneCompleted || !profile.phone) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-ink">
            Lengkapi Nama dan Nomor WhatsApp
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Nomor WhatsApp diperlukan sebelum membuat pesanan agar kami dapat
            mengirimkan nota digital dan konfirmasi pengantaran.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Lengkapi Profil
          </Link>
        </div>
      </div>
    );
  }

  if (createdResult) {
    const { order, receipt } = createdResult;
    const receiptPath = `/nota/${receipt.id}?token=${encodeURIComponent(receipt.accessToken)}`;
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-[24px] border border-primary/25 bg-surface p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle text-primary">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-primary">
                Pesanan Berhasil Dibuat
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-ink">
                Terima Kasih, {order.customerName}
              </h1>
              <p className="mt-1 font-mono text-xs text-ink-muted">
                {order.orderNumber} · {receipt.receiptNumber}
              </p>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-border rounded-[16px] bg-canvas px-4 text-sm">
            <div className="flex items-center justify-between gap-2 py-3">
              <dt className="text-ink-muted">Jumlah dan Berat</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {order.items[0]?.unitType === "crate"
                  ? `${order.items[0].qty} peti (${formatKgNumber(order.totalWeightKg)} kg)`
                  : `${formatKgNumber(order.totalWeightKg)} kg`}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-3">
              <dt className="text-ink-muted">Pengambilan</dt>
              <dd className="font-semibold text-ink">
                {getDeliveryMethodLabel(order.deliveryMethod)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-3">
              <dt className="text-ink-muted">Metode Pembayaran</dt>
              <dd className="font-semibold text-ink">
                {getPaymentMethodLabel(order.paymentMethod)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-3">
              <dt className="font-semibold text-ink">Total Pembayaran</dt>
              <dd className="font-display text-xl font-bold text-primary tabular-nums">
                {formatRupiah(order.totalAmount)}
              </dd>
            </div>
          </dl>

          {(order.paymentMethod === "transfer" ||
            order.paymentMethod === "qris_store") && (
            <div className="mt-5">
              <TransferInstructionCard
                order={order}
                storeSettings={storeSettings}
              />
            </div>
          )}

          {order.paymentMethod === "cod" && (
            <div className="mt-5 rounded-[16px] bg-surface-subtle p-4 text-sm text-primary">
              <p className="font-semibold">Pembayaran di Tempat (COD)</p>
              <p className="mt-1 text-xs leading-relaxed text-ink">
                Siapkan uang tunai sebesar{" "}
                <strong>{formatRupiah(order.totalAmount)}</strong> saat
                pengambilan di kios atau ketika kurir tiba di alamat Anda.
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={receiptPath}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Lihat Nota Digital</span>
            </Link>
            <Link
              href="/riwayat"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              <span>Riwayat Pesanan</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-32 md:pb-0">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
          Pemesanan Telur
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Pilih jumlah, metode pengambilan, dan metode pembayaran yang Anda
          inginkan.
        </p>
      </div>

      {loadingProduct && (
        <div
          role="status"
          className="rounded-[20px] border border-border bg-surface p-8 text-center text-sm text-ink-muted"
        >
          Memuat ketersediaan stok dan harga...
        </div>
      )}

      {!loadingProduct && loadError && (
        <div
          role="alert"
          className="rounded-[20px] border border-danger/30 bg-red-50 p-6 text-sm text-danger"
        >
          {loadError}
        </div>
      )}

      {!loadingProduct && !loadError && !product && (
        <div className="rounded-[20px] border border-border bg-surface p-6 text-sm text-ink-muted">
          Produk utama belum tersedia di sistem saat ini.
        </div>
      )}

      {!loadingProduct && !loadError && product && (
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="grid gap-6 lg:grid-cols-12"
          noValidate
        >
          <div className="space-y-5 lg:col-span-7">
            {/* 1. Produk & Jumlah */}
            <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-ink">
                  1. Jumlah {product.name}
                </h2>
                <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary tabular-nums">
                  Stok: {formatStockDisplay(product.stockInKg, crateWeightKg)}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setUnitType("kg");
                    setQtyInput("1");
                    setFormError(null);
                  }}
                  aria-pressed={effectiveUnitType === "kg"}
                  className={`min-h-[52px] rounded-[12px] border px-4 py-2.5 text-left transition-colors ${
                    effectiveUnitType === "kg"
                      ? "border-primary bg-surface-subtle text-primary"
                      : "border-border bg-surface text-ink hover:bg-canvas"
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Eceran per Kg
                  </span>
                  <span className="block font-display text-base font-bold tabular-nums">
                    {formatRupiah(product.pricePerKg)} / kg
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canBuyCrate}
                  onClick={() => {
                    if (!canBuyCrate) return;
                    setUnitType("crate");
                    setQtyInput("1");
                    setFormError(null);
                  }}
                  aria-pressed={effectiveUnitType === "crate"}
                  className={`min-h-[52px] rounded-[12px] border px-4 py-2.5 text-left transition-colors disabled:opacity-50 ${
                    effectiveUnitType === "crate"
                      ? "border-primary bg-surface-subtle text-primary"
                      : "border-border bg-surface text-ink hover:bg-canvas"
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Grosir per Peti ({crateWeightKg} kg)
                  </span>
                  <span className="block font-display text-base font-bold tabular-nums">
                    {formatRupiah(product.pricePerCrate)} / peti
                  </span>
                </button>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="online-qty"
                  className="block text-xs font-semibold text-ink"
                >
                  Jumlah ({effectiveUnitType === "crate" ? "Peti" : "Kg"})
                </label>
                <input
                  id="online-qty"
                  type="text"
                  inputMode={
                    effectiveUnitType === "crate" ? "numeric" : "decimal"
                  }
                  value={qtyInput}
                  onChange={(event) => {
                    setQtyInput(event.target.value);
                    setFormError(null);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-display text-lg font-bold text-ink tabular-nums"
                />
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(effectiveUnitType === "crate"
                    ? POS_CRATE_PRESETS
                    : POS_KG_PRESETS
                  ).map((val) => {
                    const reqKg =
                      effectiveUnitType === "crate" ? val * crateWeightKg : val;
                    return (
                      <button
                        key={val}
                        type="button"
                        disabled={product.stockInKg < reqKg}
                        onClick={() =>
                          setQtyInput(String(val).replace(".", ","))
                        }
                        className="min-h-[44px] rounded-[8px] border border-border bg-canvas px-3.5 text-xs font-semibold text-ink tabular-nums hover:bg-surface-subtle disabled:opacity-40"
                      >
                        {formatKgNumber(val)}{" "}
                        {effectiveUnitType === "crate" ? "peti" : "kg"}
                      </button>
                    );
                  })}
                </div>
                {!eligibility.ok && (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-medium text-danger"
                  >
                    {eligibility.reason}
                  </p>
                )}
              </div>
            </section>

            {/* 2. Pengambilan / Alamat Pengantaran */}
            <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink">
                2. Pengambilan atau Pengantaran
              </h2>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod("pickup")}
                  aria-pressed={deliveryMethod === "pickup"}
                  className={`flex min-h-[52px] items-center justify-center gap-2 rounded-[12px] border px-3 text-sm font-semibold transition-colors ${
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
                  className={`flex min-h-[52px] items-center justify-center gap-2 rounded-[12px] border px-3 text-sm font-semibold transition-colors ${
                    deliveryMethod === "delivery"
                      ? "border-primary bg-surface-subtle text-primary"
                      : "border-border bg-surface text-ink hover:bg-canvas"
                  }`}
                >
                  <Truck className="h-4 w-4" aria-hidden="true" />
                  <span>Antar ke Alamat</span>
                </button>
              </div>

              {deliveryMethod === "pickup" && storeSettings?.storeAddress && (
                <p className="mt-3 rounded-[10px] bg-canvas p-3 text-xs text-ink-muted">
                  Alamat Kios:{" "}
                  <strong className="text-ink">
                    {storeSettings.storeAddress}
                  </strong>
                </p>
              )}

              {deliveryMethod === "delivery" && (
                <div className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="delivery-address"
                      className="block text-xs font-semibold text-ink"
                    >
                      Alamat Lengkap Pengantaran
                    </label>
                    <textarea
                      id="delivery-address"
                      rows={3}
                      required
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="Nama jalan, nomor rumah/warung, RT/RW, kelurahan/kecamatan"
                      className="mt-1.5 w-full rounded-[8px] border border-border bg-surface p-3 text-sm text-ink placeholder:text-ink-muted/70"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="delivery-landmark"
                        className="block text-xs font-semibold text-ink"
                      >
                        Patokan Lokasi (Opsional)
                      </label>
                      <input
                        id="delivery-landmark"
                        type="text"
                        value={landmark}
                        onChange={(event) => setLandmark(event.target.value)}
                        placeholder="Contoh: Depan Masjid / Sebelah Apotek"
                        className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="delivery-phone"
                        className="block text-xs font-semibold text-ink"
                      >
                        Nomor HP Penerima
                      </label>
                      <input
                        id="delivery-phone"
                        type="tel"
                        inputMode="tel"
                        value={effectiveRecipientPhone}
                        onChange={(event) =>
                          setRecipientPhoneDraft(event.target.value)
                        }
                        placeholder="0812xxxxxxxx"
                        className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="delivery-notes"
                      className="block text-xs font-semibold text-ink"
                    >
                      Catatan untuk Kurir (Opsional)
                    </label>
                    <input
                      id="delivery-notes"
                      type="text"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Contoh: Kirim pagi sebelum pukul 10.00"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* 3. Metode Pembayaran */}
            <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink">
                3. Metode Pembayaran
              </h2>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "cod",
                      label: "COD",
                      desc: "Bayar tunai saat diterima",
                      icon: Banknote,
                    },
                    {
                      id: "transfer",
                      label: "Transfer Bank",
                      desc: "Transfer dan kirim bukti melalui WhatsApp",
                      icon: Building2,
                    },
                    {
                      id: "qris_store",
                      label: "QRIS Toko",
                      desc: "Pindai QRIS dan kirim bukti melalui WhatsApp",
                      icon: QrCode,
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = paymentMethod === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPaymentMethod(item.id)}
                      aria-pressed={active}
                      className={`flex min-h-[68px] flex-col items-start justify-center rounded-[12px] border p-3.5 text-left transition-colors ${
                        active
                          ? "border-primary bg-surface-subtle text-primary"
                          : "border-border bg-surface text-ink hover:bg-canvas"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{item.label}</span>
                      </div>
                      <span className="mt-1 text-xs text-ink-muted">
                        {item.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Ringkasan Checkout */}
          <div className="lg:col-span-5">
            <div className="rounded-[24px] border border-border bg-surface p-5 sm:p-6 lg:sticky lg:top-6">
              <h2 className="font-display text-lg font-bold text-ink">
                Ringkasan Pesanan
              </h2>

              <dl className="mt-4 space-y-2.5 border-b border-border pb-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Pemesan</dt>
                  <dd className="font-semibold text-ink">
                    {profile.name || profile.email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">WhatsApp</dt>
                  <dd className="font-mono text-xs font-semibold text-primary">
                    +{profile.phone}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Total Berat</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    {pricing ? `${formatKgNumber(pricing.weightKg)} kg` : "-"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Subtotal Telur</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    {pricing ? formatRupiah(pricing.subtotal) : "-"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Ongkos Kirim</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    {deliveryMethod === "pickup"
                      ? "Rp 0"
                      : deliveryFee === 0 &&
                          (storeSettings?.freeDeliveryMinKg ?? 0) > 0 &&
                          (pricing?.weightKg ?? 0) >=
                            (storeSettings?.freeDeliveryMinKg ?? 0)
                        ? "Gratis"
                        : formatRupiah(deliveryFee)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Total Bayar
                </span>
                <span className="font-display text-[28px] font-bold text-primary tabular-nums">
                  {formatRupiah(grandTotal)}
                </span>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-[12px] border border-danger/30 bg-red-50 p-3 text-xs font-medium text-danger"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{formError}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                className="mt-5 hidden min-h-[52px] w-full items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50 md:inline-flex"
              >
                {submitting ? "Memproses Pesanan..." : "Konfirmasi Pesanan"}
              </button>
            </div>
          </div>

          {/* Mobile Sticky Checkout CTA Bar */}
          <div className="fixed inset-x-0 bottom-[calc(61px+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface px-4 py-3 md:hidden">
            {formError && (
              <p
                role="alert"
                className="mx-auto mb-2 max-w-[640px] rounded-[8px] bg-red-50 px-3 py-1.5 text-xs font-medium text-danger"
              >
                {formError}
              </p>
            )}
            <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-ink-muted">
                  Total Bayar
                </p>
                <p className="font-display text-lg font-bold text-primary tabular-nums">
                  {formatRupiah(grandTotal)}
                </p>
              </div>
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex min-h-[48px] items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                {submitting ? "Memproses..." : "Konfirmasi Pesanan"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default function OnlineCheckoutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas pb-20 text-ink md:pb-12">
      <header className="sticky top-0 z-40 border-b border-border bg-surface shadow-[0_2px_12px_rgba(0,64,36,0.06)]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-2.5 sm:gap-4 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-h-[44px] min-w-0 items-center gap-2.5 sm:gap-3">
            <Image
              src="/images/diamond-egg-mark.jpg"
              alt="Logo Diamond Egg Suppliers"
              width={40}
              height={40}
              priority
              className="h-9 w-9 shrink-0 rounded-[8px] object-cover sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold leading-tight text-primary sm:text-base">
                Diamond Egg Suppliers
              </p>
              <p className="truncate text-[11px] text-ink-muted sm:text-xs">
                Pemesanan
              </p>
            </div>
          </Link>

          <HeaderAuthActions />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8"
      >
        <Suspense
          fallback={
            <div
              role="status"
              className="rounded-[20px] border border-border bg-surface p-8 text-center text-sm text-ink-muted"
            >
              Menyiapkan formulir pemesanan...
            </div>
          }
        >
          <OnlineCheckoutInner />
        </Suspense>
      </main>

      <BottomNav variant="public" />
    </div>
  );
}
