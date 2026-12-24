"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  QrCode,
  Scale,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PosReceiptPanel } from "@/components/pos/PosReceiptPanel";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  POS_CASH_PRESETS,
  POS_CRATE_PRESETS,
  POS_KG_PRESETS,
  calculateCashChange,
} from "@/lib/domain/orders";
import { calculateItemSubtotal, formatRupiah } from "@/lib/domain/pricing";
import { STAFF_ROLES } from "@/lib/domain/roles";
import {
  CRATE_WEIGHT_KG,
  MIN_KG_PURCHASE,
  canPurchaseUnit,
  formatKgNumber,
  formatStockDisplay,
  isLowStock,
  parseDecimalInput,
  parseWholeNumberInput,
} from "@/lib/domain/stock";
import {
  createPosTransaction,
  type CreatePosTransactionResult,
} from "@/lib/firebase/order-service";
import { subscribeStoreSettings } from "@/lib/firebase/settings-service";
import { subscribeMainProduct } from "@/lib/firebase/stock-service";
import type { Product, StoreSettings, UnitType } from "@/types/domain";

type PosPaymentMethod = "cash" | "transfer" | "qris_store";

function KasirPosContent() {
  const { profile } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [unitType, setUnitType] = useState<UnitType>("kg");
  const [qtyInput, setQtyInput] = useState<string>("1");
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("cash");
  const [cashInput, setCashInput] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [failedQrisUrl, setFailedQrisUrl] = useState<string | null>(null);
  const [lastResult, setLastResult] =
    useState<CreatePosTransactionResult | null>(null);

  useEffect(() => {
    const unsubProduct = subscribeMainProduct(
      (nextProduct) => {
        setProduct(nextProduct);
        setLoadError(null);
        setLoading(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoading(false);
      },
    );

    const unsubSettings = subscribeStoreSettings(
      (nextSettings) => {
        setStoreSettings(nextSettings);
      },
      () => {
        // Pengaturan toko bersifat opsional untuk transaksi POS
      },
    );

    return () => {
      unsubProduct();
      unsubSettings();
    };
  }, []);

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
      return { ok: false, requiredKg: 0, reason: "Data produk belum tersedia." };
    }
    if (!product.isAvailable) {
      return {
        ok: false,
        requiredKg: 0,
        reason: "Produk sedang ditandai tidak tersedia di menu Stok.",
      };
    }
    if (parsedQty === null) {
      return {
        ok: false,
        requiredKg: 0,
        reason:
          effectiveUnitType === "crate"
            ? "Masukkan jumlah peti berupa bilangan bulat minimal 1."
            : `Masukkan jumlah berat minimal ${MIN_KG_PURCHASE} kg.`,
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

  const totalAmount = pricing?.subtotal ?? 0;
  const parsedCash = useMemo(() => {
    if (!cashInput.trim()) {
      return totalAmount;
    }
    return parseWholeNumberInput(cashInput.replace(/[.,]/g, ""));
  }, [cashInput, totalAmount]);

  const cashCalc = useMemo(() => {
    if (paymentMethod !== "cash" || !pricing) {
      return { isSufficient: true, change: 0, shortage: 0 };
    }
    if (parsedCash === null) {
      return { isSufficient: false, change: 0, shortage: totalAmount };
    }
    return calculateCashChange(totalAmount, parsedCash);
  }, [paymentMethod, pricing, parsedCash, totalAmount]);

  function handleSwitchUnit(nextUnit: UnitType) {
    setFormError(null);
    if (nextUnit === "crate" && !canBuyCrate) {
      return;
    }
    setUnitType(nextUnit);
    setQtyInput(nextUnit === "crate" ? "1" : "1");
    setCashInput("");
  }

  function handleSelectPreset(value: number) {
    setFormError(null);
    setQtyInput(String(value).replace(".", ","));
    setCashInput("");
  }

  function handleResetForNewTransaction() {
    setLastResult(null);
    setFormError(null);
    setUnitType("kg");
    setQtyInput("1");
    setPaymentMethod("cash");
    setCashInput("");
    setCustomerName("");
    setCustomerPhone("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !product || parsedQty === null || !pricing) {
      return;
    }
    setFormError(null);

    if (paymentMethod === "cash" && !cashCalc.isSufficient) {
      setFormError(
        `Uang tunai kurang ${formatRupiah(cashCalc.shortage)} dari total belanja.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await createPosTransaction({
        actor: {
          id: profile.id,
          name: profile.name || profile.email,
          role: profile.role,
        },
        unitType: effectiveUnitType,
        quantity: parsedQty,
        paymentMethod,
        cashReceived:
          paymentMethod === "cash" ? (parsedCash ?? totalAmount) : totalAmount,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
      });

      setLastResult(result);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan transaksi kasir.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const lowStock = product
    ? isLowStock(product.stockInKg, product.minStockThresholdKg)
    : false;
  const canSubmit =
    Boolean(pricing && eligibility.ok && !submitting) &&
    (paymentMethod !== "cash" || cashCalc.isSufficient);

  return (
    <div className="space-y-6 pb-32 md:pb-0">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
            Menu Kasir Kios (POS)
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Pilih preset cepat berat kg atau peti, konfirmasi pembayaran lunas,
            dan terbitkan nota PDF atau WhatsApp dalam hitungan detik.
          </p>
        </div>

        {product && !loading && (
          <div className="flex items-center gap-2.5 rounded-[12px] bg-deep-dark px-4 py-2.5 text-canvas">
            <Scale className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div>
              <p className="text-[11px] text-ink-dark-muted">Stok Real-Time</p>
              <p className="font-display text-sm font-bold text-white tabular-nums">
                {formatStockDisplay(product.stockInKg, product.crateWeightKg)}
              </p>
            </div>
            {lowStock && product.stockInKg > 0 && (
              <span className="rounded-full bg-warning-wash px-2 py-0.5 text-[11px] font-semibold text-warning">
                Menipis
              </span>
            )}
          </div>
        )}
      </section>

      {loading && (
        <div
          role="status"
          className="rounded-[20px] border border-border bg-surface p-8 text-center text-sm text-ink-muted"
        >
          Memuat harga dan stok real-time kios dari Firestore...
        </div>
      )}

      {!loading && loadError && (
        <div
          role="alert"
          className="rounded-[20px] border border-danger/30 bg-red-50 p-6 text-sm text-danger"
        >
          <p className="font-semibold">Gagal memuat data produk kasir</p>
          <p className="mt-1">{loadError}</p>
        </div>
      )}

      {!loading && !loadError && !product && (
        <div className="rounded-[20px] border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-bold text-ink">
            Produk Utama Belum Tersedia
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Buat dokumen{" "}
            <code className="rounded-[6px] bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-primary">
              products/telur-ayam-negeri
            </code>{" "}
            di Firebase Console sesuai SETUP_FIREBASE.md untuk mulai bertransaksi.
          </p>
        </div>
      )}

      {lastResult && profile && (
        <PosReceiptPanel
          result={lastResult}
          storeSettings={storeSettings}
          actorRole={profile.role}
          onStartNewTransaction={handleResetForNewTransaction}
        />
      )}

      {!loading && !loadError && product && !lastResult && (
        <form
          id="pos-checkout-form"
          onSubmit={(event) => void handleSubmit(event)}
          className="grid gap-6 md:grid-cols-12"
          noValidate
        >
          {/* Kolom Kiri: Pilih Satuan, Preset 1-Tap & Info Pelanggan Opsional */}
          <div className="space-y-5 md:col-span-7">
            <div className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-ink">
                    {product.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Eceran {formatRupiah(product.pricePerKg)}/kg · Grosir{" "}
                    {formatRupiah(product.pricePerCrate)}/peti ({crateWeightKg}{" "}
                    kg)
                  </p>
                </div>
                {!product.isAvailable && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-danger">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Produk Nonaktif</span>
                  </span>
                )}
              </div>

              <div
                role="group"
                aria-label="Pilih satuan penjualan"
                className="mt-5 grid grid-cols-2 gap-3"
              >
                <button
                  type="button"
                  onClick={() => handleSwitchUnit("kg")}
                  aria-pressed={effectiveUnitType === "kg"}
                  className={`min-h-[52px] rounded-[12px] border px-4 py-2.5 text-left transition-colors ${
                    effectiveUnitType === "kg"
                      ? "border-primary bg-surface-subtle text-primary"
                      : "border-border bg-surface text-ink hover:bg-canvas"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    Eceran (Kg)
                  </span>
                  <span className="block font-display text-base font-bold tabular-nums">
                    {formatRupiah(product.pricePerKg)} / kg
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchUnit("crate")}
                  disabled={!canBuyCrate}
                  aria-pressed={effectiveUnitType === "crate"}
                  className={`min-h-[52px] rounded-[12px] border px-4 py-2.5 text-left transition-colors disabled:opacity-50 ${
                    effectiveUnitType === "crate"
                      ? "border-primary bg-surface-subtle text-primary"
                      : "border-border bg-surface text-ink hover:bg-canvas"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    Grosir (Peti {crateWeightKg} kg)
                  </span>
                  <span className="block font-display text-base font-bold tabular-nums">
                    {formatRupiah(product.pricePerCrate)} / peti
                  </span>
                </button>
              </div>

              {!canBuyCrate && product.stockInKg >= MIN_KG_PURCHASE && (
                <p className="mt-3 rounded-[10px] bg-warning-wash px-3 py-2 text-xs font-medium text-warning">
                  Stok kurang dari 1 peti ({crateWeightKg} kg). Penjualan
                  otomatis dialihkan ke satuan eceran kg.
                </p>
              )}

              <div className="mt-5">
                <p className="text-xs font-semibold text-ink-muted">
                  Preset Cepat 1-Tap (
                  {effectiveUnitType === "crate" ? "Peti" : "Kilogram"})
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-2.5">
                  {(effectiveUnitType === "crate"
                    ? POS_CRATE_PRESETS
                    : POS_KG_PRESETS
                  ).map((presetValue) => {
                    const isSelected = parsedQty === presetValue;
                    const presetRequiredKg =
                      effectiveUnitType === "crate"
                        ? presetValue * crateWeightKg
                        : presetValue;
                    const disabled = product.stockInKg < presetRequiredKg;
                    return (
                      <button
                        key={presetValue}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectPreset(presetValue)}
                        className={`min-h-[48px] rounded-[10px] border px-3 text-sm font-semibold tabular-nums transition-colors disabled:opacity-45 ${
                          isSelected
                            ? "border-primary bg-primary text-white"
                            : "border-border bg-canvas text-ink hover:bg-surface-subtle"
                        }`}
                      >
                        {formatKgNumber(presetValue)}{" "}
                        {effectiveUnitType === "crate" ? "peti" : "kg"}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="pos-qty"
                  className="block text-sm font-semibold text-ink"
                >
                  Jumlah{" "}
                  {effectiveUnitType === "crate"
                    ? "Peti (bilangan bulat)"
                    : `Kilogram (minimal ${MIN_KG_PURCHASE} kg, boleh desimal)`}
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <input
                    id="pos-qty"
                    type="text"
                    inputMode={
                      effectiveUnitType === "crate" ? "numeric" : "decimal"
                    }
                    value={qtyInput}
                    onChange={(event) => {
                      setQtyInput(event.target.value);
                      setFormError(null);
                    }}
                    placeholder={
                      effectiveUnitType === "crate" ? "Contoh: 2" : "Contoh: 1,5"
                    }
                    className="min-h-[48px] flex-1 rounded-[8px] border border-border bg-surface px-4 font-display text-lg font-bold text-ink tabular-nums"
                  />
                  <span className="shrink-0 rounded-[8px] bg-canvas px-3.5 py-3 text-sm font-semibold text-ink-muted">
                    {effectiveUnitType === "crate" ? "peti" : "kg"}
                  </span>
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
            </div>

            <div className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-display text-base font-bold text-ink">
                Data Pelanggan (Opsional)
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Isi nomor WhatsApp jika pelanggan ingin langsung menerima tautan
                nota digital.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pos-customer-name"
                    className="block text-xs font-semibold text-ink"
                  >
                    Nama Pelanggan
                  </label>
                  <input
                    id="pos-customer-name"
                    type="text"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    placeholder="Default: Pelanggan Kios"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pos-customer-phone"
                    className="block text-xs font-semibold text-ink"
                  >
                    No. WhatsApp
                  </label>
                  <input
                    id="pos-customer-phone"
                    type="tel"
                    inputMode="tel"
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Pembayaran Lunas & Ringkasan Kasir */}
          <div className="space-y-5 md:col-span-5">
            <div className="rounded-[24px] border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink">
                Ringkasan Pembayaran (Lunas)
              </h2>

              <dl className="mt-4 space-y-2.5 border-b border-border pb-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Total Berat</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    {pricing ? `${formatKgNumber(pricing.weightKg)} kg` : "0 kg"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Harga Satuan</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    {pricing
                      ? `${formatRupiah(pricing.unitPrice)} / ${effectiveUnitType === "crate" ? "peti" : "kg"}`
                      : "-"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 pt-1">
                  <dt className="font-semibold text-ink">Total Bayar</dt>
                  <dd className="font-display text-[28px] font-bold text-primary tabular-nums">
                    {formatRupiah(totalAmount)}
                  </dd>
                </div>
              </dl>

              <div className="mt-5">
                <p className="text-xs font-semibold text-ink-muted">
                  Metode Pembayaran Kios
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "cash", label: "Tunai", icon: Banknote },
                      { id: "transfer", label: "Transfer", icon: Building2 },
                      { id: "qris_store", label: "QRIS Toko", icon: QrCode },
                    ] as const
                  ).map((method) => {
                    const Icon = method.icon;
                    const active = paymentMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(method.id);
                          setFormError(null);
                        }}
                        aria-pressed={active}
                        className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[10px] border px-2 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? "border-primary bg-surface-subtle text-primary"
                            : "border-border bg-surface text-ink hover:bg-canvas"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{method.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === "cash" && (
                <div className="mt-5 space-y-3 rounded-[16px] bg-canvas p-4">
                  <p className="text-xs font-semibold text-ink">
                    Preset Cepat Uang Tunai
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!pricing}
                      onClick={() => setCashInput(String(totalAmount))}
                      className={`min-h-[44px] rounded-[8px] border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        parsedCash === totalAmount && pricing
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-surface text-ink hover:bg-surface-subtle"
                      }`}
                    >
                      Uang Pas
                    </button>
                    {POS_CASH_PRESETS.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        disabled={!pricing}
                        onClick={() => setCashInput(String(amount))}
                        className={`min-h-[44px] rounded-[8px] border px-3 text-xs font-semibold tabular-nums transition-colors disabled:opacity-50 ${
                          parsedCash === amount
                            ? "border-primary bg-primary text-white"
                            : "border-border bg-surface text-ink hover:bg-surface-subtle"
                        }`}
                      >
                        {formatRupiah(amount)}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="pos-cash-received"
                      className="block text-xs font-semibold text-ink"
                    >
                      Nominal Uang Diterima (Rp)
                    </label>
                    <input
                      id="pos-cash-received"
                      type="text"
                      inputMode="numeric"
                      value={cashInput}
                      onChange={(event) => {
                        setCashInput(event.target.value);
                        setFormError(null);
                      }}
                      placeholder={
                        totalAmount > 0
                          ? `Default uang pas (${totalAmount})`
                          : "0"
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-display text-base font-bold text-ink tabular-nums"
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="text-xs font-semibold text-ink-muted">
                      {cashCalc.isSufficient ? "Kembalian" : "Uang Kurang"}
                    </span>
                    <span
                      className={`font-display text-xl font-bold tabular-nums ${
                        cashCalc.isSufficient ? "text-primary" : "text-danger"
                      }`}
                    >
                      {formatRupiah(
                        cashCalc.isSufficient
                          ? cashCalc.change
                          : cashCalc.shortage,
                      )}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod !== "cash" && (
                <div className="mt-5 rounded-[14px] bg-surface-subtle p-3.5 text-xs text-primary">
                  <p className="font-semibold">
                    Pastikan dana{" "}
                    {paymentMethod === "transfer"
                      ? "Transfer Bank"
                      : "QRIS Toko"}{" "}
                    sudah masuk sebelum menyimpan transaksi lunas.
                  </p>
                  {storeSettings?.bankAccountNumber &&
                    paymentMethod === "transfer" && (
                      <p className="mt-1 font-mono text-ink">
                        {storeSettings.bankName}:{" "}
                        {storeSettings.bankAccountNumber} (a.n.{" "}
                        {storeSettings.bankAccountHolder ||
                          storeSettings.storeName}
                        )
                      </p>
                    )}
                  {paymentMethod === "qris_store" &&
                    storeSettings?.qrisImageUrl &&
                    failedQrisUrl !== storeSettings.qrisImageUrl && (
                      <div className="mt-3 flex flex-col items-center rounded-[10px] border border-border bg-surface p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={storeSettings.qrisImageUrl}
                          alt={`QRIS ${storeSettings.storeName}`}
                          width={160}
                          height={160}
                          onError={() =>
                            setFailedQrisUrl(storeSettings.qrisImageUrl ?? null)
                          }
                          className="h-40 w-40 rounded-[8px] object-contain"
                        />
                        <span className="mt-1.5 text-[11px] text-ink-muted">
                          Tunjukkan ke pelanggan untuk scan QRIS toko
                        </span>
                      </div>
                    )}
                  {paymentMethod === "qris_store" &&
                    storeSettings?.qrisImageUrl &&
                    failedQrisUrl === storeSettings.qrisImageUrl && (
                      <p className="mt-1.5 text-warning">
                        Gambar QRIS gagal dimuat. Periksa tautan QRIS di
                        pengaturan toko.
                      </p>
                    )}
                </div>
              )}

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
                className="mt-5 hidden min-h-[52px] w-full items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50 md:inline-flex"
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>
                  {submitting
                    ? "Menyimpan Transaksi..."
                    : "Simpan Transaksi & Terbitkan Nota"}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Sticky Bottom CTA Bar di atas BottomNav */}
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
                  Total ({pricing ? `${formatKgNumber(pricing.weightKg)} kg` : "0 kg"})
                </p>
                <p className="font-display text-lg font-bold text-primary tabular-nums">
                  {formatRupiah(totalAmount)}
                </p>
              </div>
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                <span>{submitting ? "Menyimpan..." : "Bayar & Terbitkan Nota"}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default function KasirPosPage() {
  return (
    <DashboardShell allowedRoles={STAFF_ROLES}>
      <KasirPosContent />
    </DashboardShell>
  );
}
