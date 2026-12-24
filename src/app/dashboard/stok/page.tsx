"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  PackagePlus,
  SlidersHorizontal,
  Tag,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { StockLogHistory } from "@/components/stock/StockLogHistory";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import { formatRupiah } from "@/lib/domain/pricing";
import {
  STAFF_ROLES,
  canAdjustStockManually,
  canEditProductPrices,
} from "@/lib/domain/roles";
import {
  computeDamagedStockResult,
  computeRestockResult,
  computeStockAdjustmentResult,
  formatKgNumber,
  formatStockDisplay,
  isLowStock,
  parseDecimalInput,
  parseWholeNumberInput,
} from "@/lib/domain/stock";
import {
  adjustStockManually,
  recordDamagedStock,
  recordStockIn,
  subscribeMainProduct,
  subscribeStockLogs,
  updateProductPricingAndSettings,
} from "@/lib/firebase/stock-service";
import type { Product, StockLog, UnitType } from "@/types/domain";

type StockTab = "restock" | "damaged" | "pricing" | "adjust";

function StockManagementContent() {
  const { profile } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [productLoading, setProductLoading] = useState(true);
  const [productError, setProductError] = useState<string | null>(null);

  const [logs, setLogs] = useState<StockLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StockTab>("restock");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Restock form state
  const [restockUnit, setRestockUnit] = useState<UnitType>("crate");
  const [restockQty, setRestockQty] = useState("1");
  const [restockCostDraft, setRestockCostDraft] = useState<string | null>(null);
  const [restockNote, setRestockNote] = useState("");

  // Damaged egg form state
  const [damagedKgInput, setDamagedKgInput] = useState("0.5");
  const [damagedNote, setDamagedNote] = useState("");

  // Pricing & threshold form state (Admin / Owner)
  const [pricePerKgDraft, setPricePerKgDraft] = useState<string | null>(null);
  const [pricePerCrateDraft, setPricePerCrateDraft] = useState<string | null>(
    null,
  );
  const [minThresholdDraft, setMinThresholdDraft] = useState<string | null>(
    null,
  );
  const [isAvailableDraft, setIsAvailableDraft] = useState<boolean | null>(
    null,
  );
  const [priceReasonInput, setPriceReasonInput] = useState("");

  // Stock opname / adjustment form state (Admin / Owner)
  const [adjustTargetInput, setAdjustTargetInput] = useState("");
  const [adjustReasonInput, setAdjustReasonInput] = useState("");

  const canEditPrices = canEditProductPrices(profile?.role);
  const canAdjust = canAdjustStockManually(profile?.role);

  const effectiveRestockCost =
    restockCostDraft ?? (product ? String(product.latestCostPerKg) : "");
  const effectivePricePerKg =
    pricePerKgDraft ?? (product ? String(product.pricePerKg) : "");
  const effectivePricePerCrate =
    pricePerCrateDraft ?? (product ? String(product.pricePerCrate) : "");
  const effectiveMinThreshold =
    minThresholdDraft ?? (product ? String(product.minStockThresholdKg) : "");
  const effectiveIsAvailable =
    isAvailableDraft ?? (product ? product.isAvailable : true);

  useEffect(() => {
    const unsubProduct = subscribeMainProduct(
      (nextProduct) => {
        setProduct(nextProduct);
        setProductError(null);
        setProductLoading(false);
      },
      (err) => {
        setProductError(err.message);
        setProductLoading(false);
      },
    );

    const unsubLogs = subscribeStockLogs(
      50,
      (nextLogs) => {
        setLogs(nextLogs);
        setLogsError(null);
        setLogsLoading(false);
      },
      (err) => {
        setLogsError(err.message);
        setLogsLoading(false);
      },
    );

    return () => {
      unsubProduct();
      unsubLogs();
    };
  }, []);

  // Safe live previews
  const restockCostParsed = parseWholeNumberInput(effectiveRestockCost);
  const restockPreview = (() => {
    if (!product) return null;
    const qty =
      restockUnit === "crate"
        ? parseWholeNumberInput(restockQty)
        : parseDecimalInput(restockQty);
    if (qty === null || qty <= 0) return null;
    try {
      return computeRestockResult(
        product.stockInKg,
        restockUnit,
        qty,
        product.crateWeightKg,
      );
    } catch {
      return null;
    }
  })();

  const damagedPreview = (() => {
    if (!product) return null;
    const kg = parseDecimalInput(damagedKgInput);
    if (kg === null || kg <= 0) return null;
    try {
      return computeDamagedStockResult(
        product.stockInKg,
        kg,
        product.latestCostPerKg,
      );
    } catch {
      return null;
    }
  })();

  const adjustPreview = (() => {
    if (!product) return null;
    const target = parseDecimalInput(adjustTargetInput);
    if (target === null || target < 0) return null;
    try {
      return computeStockAdjustmentResult(product.stockInKg, target);
    } catch {
      return null;
    }
  })();

  async function handleRestockSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !product) return;

    setFeedback(null);
    const quantity =
      restockUnit === "crate"
        ? parseWholeNumberInput(restockQty)
        : parseDecimalInput(restockQty);
    const costPerKg = parseWholeNumberInput(effectiveRestockCost);

    if (quantity === null || quantity <= 0) {
      setFeedback({
        type: "error",
        text:
          restockUnit === "crate"
            ? "Masukkan jumlah peti berupa bilangan bulat positif."
            : "Masukkan jumlah kg positif (contoh: 5 atau 12,5).",
      });
      return;
    }

    if (costPerKg === null) {
      setFeedback({
        type: "error",
        text: "Masukkan harga modal per kg berupa angka bulat non-negatif.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await recordStockIn({
        actor: profile,
        unitType: restockUnit,
        quantity,
        costPerKg,
        note: restockNote,
      });
      setRestockNote("");
      setRestockCostDraft(null);
      setFeedback({
        type: "success",
        text: `Stok masuk +${formatKgNumber(result.addedKg)} kg berhasil dicatat. Total stok kini ${formatStockDisplay(result.stockAfterKg, product.crateWeightKg)}.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error ? error.message : "Gagal mencatat stok masuk.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDamagedSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !product) return;

    setFeedback(null);
    const damagedKg = parseDecimalInput(damagedKgInput);
    if (damagedKg === null || damagedKg <= 0) {
      setFeedback({
        type: "error",
        text: "Masukkan berat telur pecah/susut yang valid (contoh: 0,5 atau 1,25).",
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await recordDamagedStock({
        actor: profile,
        damagedKg,
        note: damagedNote,
      });
      setDamagedNote("");
      setFeedback({
        type: "success",
        text: `Susut telur tercatat. Sisa stok ${formatStockDisplay(result.stockAfterKg, product.crateWeightKg)} dengan estimasi kerugian ${formatRupiah(result.lossAmount)}.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal mencatat telur pecah/susut.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePricingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !product) return;

    setFeedback(null);
    const parsedPricePerKg = parseWholeNumberInput(effectivePricePerKg);
    const parsedPricePerCrate = parseWholeNumberInput(effectivePricePerCrate);
    const parsedMinThreshold = parseDecimalInput(effectiveMinThreshold);

    if (parsedPricePerKg === null || parsedPricePerCrate === null) {
      setFeedback({
        type: "error",
        text: "Masukkan harga eceran dan harga grosir dalam angka bulat Rupiah tanpa tanda baca.",
      });
      return;
    }

    if (parsedMinThreshold === null) {
      setFeedback({
        type: "error",
        text: "Masukkan batas peringatan stok menipis (kg) berupa angka non-negatif.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await updateProductPricingAndSettings({
        actor: profile,
        pricePerKg: parsedPricePerKg,
        pricePerCrate: parsedPricePerCrate,
        minStockThresholdKg: parsedMinThreshold,
        isAvailable: effectiveIsAvailable,
        reason: priceReasonInput,
      });
      setPriceReasonInput("");
      setPricePerKgDraft(null);
      setPricePerCrateDraft(null);
      setMinThresholdDraft(null);
      setIsAvailableDraft(null);
      setFeedback({
        type: "success",
        text: "Harga jual dan batas stok menipis berhasil diperbarui serta tercatat di audit log.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error ? error.message : "Gagal memperbarui harga.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdjustSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !product) return;

    setFeedback(null);
    const targetStockKg = parseDecimalInput(adjustTargetInput);
    if (targetStockKg === null) {
      setFeedback({
        type: "error",
        text: "Masukkan angka stok aktual hasil hitung fisik (contoh: 85 atau 85,5).",
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await adjustStockManually({
        actor: profile,
        targetStockKg,
        reason: adjustReasonInput,
      });
      setAdjustTargetInput("");
      setAdjustReasonInput("");
      setFeedback({
        type: "success",
        text: `Stok opname berhasil disesuaikan (${result.changeKg > 0 ? "+" : ""}${formatKgNumber(result.changeKg)} kg) menjadi ${formatStockDisplay(result.stockAfterKg, product.crateWeightKg)}.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan penyesuaian stok.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const lowStock = product
    ? isLowStock(product.stockInKg, product.minStockThresholdKg)
    : false;

  const allTabs: {
    id: StockTab;
    label: string;
    icon: typeof PackagePlus;
    visible: boolean;
  }[] = [
    {
      id: "restock",
      label: "Stok Masuk (+HPP)",
      icon: PackagePlus,
      visible: true,
    },
    {
      id: "damaged",
      label: "Telur Pecah/Susut",
      icon: AlertTriangle,
      visible: true,
    },
    {
      id: "pricing",
      label: "Harga & Threshold",
      icon: Tag,
      visible: canEditPrices,
    },
    {
      id: "adjust",
      label: "Stok Opname",
      icon: SlidersHorizontal,
      visible: canAdjust,
    },
  ];
  const tabs = allTabs.filter((t) => t.visible);
  const currentTab: StockTab = tabs.some((t) => t.id === activeTab)
    ? activeTab
    : "restock";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
          Manajemen Stok Real-Time
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Konversi baku 1 peti = {product?.crateWeightKg ?? 10} kg. Seluruh
          perubahan stok diproses atomik melalui Firestore Transaction.
        </p>
      </div>

      {productLoading && (
        <div
          role="status"
          className="rounded-[24px] bg-deep-dark p-6 text-sm text-ink-dark-muted"
        >
          Memuat data stok Telur Ayam Negeri dari Firestore...
        </div>
      )}

      {!productLoading && productError && (
        <div
          role="alert"
          className="rounded-[20px] border border-danger/30 bg-red-50 p-5 text-sm text-danger"
        >
          <p className="font-semibold">Gagal terhubung ke data stok</p>
          <p className="mt-1 text-xs">{productError}</p>
        </div>
      )}

      {!productLoading && !productError && !product && (
        <div className="rounded-[20px] border border-accent bg-warning-wash p-6 text-warning">
          <p className="font-display text-lg font-bold">
            Dokumen produk belum dibuat di Firestore
          </p>
          <p className="mt-1 text-sm leading-relaxed">
            Buat dokumen{" "}
            <code className="rounded-[6px] bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
              products/telur-ayam-negeri
            </code>{" "}
            di Firebase Console mengikuti Langkah 5C pada SETUP_FIREBASE.md agar
            stok dan transaksi bisa berjalan.
          </p>
        </div>
      )}

      {!productLoading && !productError && product && (
        <>
          <section
            aria-label="Ringkasan stok real-time saat ini"
            className="rounded-[24px] bg-deep-dark p-6 text-canvas sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-ink-dark-muted">
                  {product.name} · SKU {product.sku}
                </p>
                <p className="mt-1.5 font-display text-[28px] font-bold leading-tight text-white tabular-nums sm:text-[36px]">
                  {formatStockDisplay(product.stockInKg, product.crateWeightKg)}
                </p>
                <p className="mt-1 font-mono text-xs text-ink-dark-muted">
                  Pembaruan terakhir: {formatIndonesianDateTime(product.updatedAt)}{" "}
                  WIB
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {product.stockInKg <= 0 ? (
                  <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-danger">
                    Stok Habis
                  </span>
                ) : lowStock ? (
                  <span className="rounded-full bg-warning-wash px-3 py-1 text-xs font-semibold text-warning">
                    Stok Menipis (batas {formatKgNumber(product.minStockThresholdKg)}{" "}
                    kg)
                  </span>
                ) : (
                  <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary">
                    Stok Aman
                  </span>
                )}

                {!product.isAvailable && (
                  <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-deep-dark">
                    Etalase Nonaktif
                  </span>
                )}
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-white/12 pt-5 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-dark-muted">
                  Harga Eceran (kg)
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
                  Harga Modal Terakhir (HPP/kg)
                </dt>
                <dd className="mt-1 font-display text-xl font-bold text-surface-subtle tabular-nums">
                  {formatRupiah(product.latestCostPerKg)}
                </dd>
              </div>
            </dl>
          </section>

          {feedback && (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={`flex items-start gap-2.5 rounded-[12px] border p-4 text-sm ${
                feedback.type === "error"
                  ? "border-danger/30 bg-red-50 text-danger"
                  : "border-primary/25 bg-surface-subtle text-primary"
              }`}
            >
              {feedback.type === "error" ? (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <p>{feedback.text}</p>
            </div>
          )}

          <section
            aria-label="Formulir aksi stok"
            className="rounded-[24px] border border-border bg-surface p-5 sm:p-6"
          >
            <div
              role="tablist"
              aria-label="Pilihan tindakan stok"
              className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setFeedback(null);
                    }}
                    className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-4 text-xs font-semibold transition-colors sm:text-sm ${
                      active
                        ? "bg-primary text-white"
                        : "border border-border bg-surface text-ink hover:bg-surface-subtle"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {currentTab === "restock" && (
              <form
                onSubmit={(event) => void handleRestockSubmit(event)}
                className="mt-6 grid gap-5 lg:grid-cols-12"
              >
                <div className="space-y-4 lg:col-span-7">
                  <div>
                    <span className="block text-sm font-semibold text-ink">
                      Satuan Input Stok Masuk
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRestockUnit("crate")}
                        aria-pressed={restockUnit === "crate"}
                        className={`min-h-[44px] rounded-[8px] border text-sm font-semibold transition-colors ${
                          restockUnit === "crate"
                            ? "border-primary bg-surface-subtle text-primary"
                            : "border-border bg-surface text-ink hover:bg-canvas"
                        }`}
                      >
                        Per Peti ({product.crateWeightKg} kg)
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestockUnit("kg")}
                        aria-pressed={restockUnit === "kg"}
                        className={`min-h-[44px] rounded-[8px] border text-sm font-semibold transition-colors ${
                          restockUnit === "kg"
                            ? "border-primary bg-surface-subtle text-primary"
                            : "border-border bg-surface text-ink hover:bg-canvas"
                        }`}
                      >
                        Per Kilogram (kg)
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="restock-qty"
                        className="block text-sm font-semibold text-ink"
                      >
                        Jumlah Masuk ({restockUnit === "crate" ? "Peti" : "Kg"})
                      </label>
                      <input
                        id="restock-qty"
                        type="text"
                        inputMode={restockUnit === "crate" ? "numeric" : "decimal"}
                        required
                        value={restockQty}
                        onChange={(event) => setRestockQty(event.target.value)}
                        placeholder={restockUnit === "crate" ? "Contoh: 5" : "Contoh: 12,5"}
                        className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="restock-cost"
                        className="block text-sm font-semibold text-ink"
                      >
                        Harga Modal Terakhir / kg (Rp)
                      </label>
                      <input
                        id="restock-cost"
                        type="text"
                        inputMode="numeric"
                        required
                        value={effectiveRestockCost}
                        onChange={(event) =>
                          setRestockCostDraft(event.target.value)
                        }
                        placeholder="Contoh: 24000"
                        className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="restock-note"
                      className="block text-sm font-semibold text-ink"
                    >
                      Catatan Supplier / Pengiriman (Opsional)
                    </label>
                    <input
                      id="restock-note"
                      type="text"
                      value={restockNote}
                      onChange={(event) => setRestockNote(event.target.value)}
                      placeholder="Contoh: Kiriman pagi dari peternak"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                    />
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-[16px] bg-canvas p-5 lg:col-span-5">
                  <div>
                    <p className="text-xs font-semibold text-ink-muted">
                      Pratinjau Penambahan Stok
                    </p>
                    {restockPreview ? (
                      <dl className="mt-3 space-y-2 text-sm tabular-nums">
                        <div className="flex justify-between">
                          <dt className="text-ink-muted">Tambahan Berat</dt>
                          <dd className="font-semibold text-primary">
                            +{formatKgNumber(restockPreview.addedKg)} kg
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-ink-muted">Stok Setelah Masuk</dt>
                          <dd className="font-bold text-ink">
                            {formatStockDisplay(
                              restockPreview.stockAfterKg,
                              product.crateWeightKg,
                            )}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-ink-muted">HPP Modal Baru</dt>
                          <dd className="font-semibold text-ink">
                            {restockCostParsed !== null
                              ? `${formatRupiah(restockCostParsed)}/kg`
                              : "Angka tidak valid"}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="mt-2 text-xs text-ink-muted">
                        Masukkan jumlah valid ({restockUnit === "crate" ? "bilangan bulat peti" : "angka kg positif, bisa memakai koma atau titik"}).
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={
                      submitting || !restockPreview || restockCostParsed === null
                    }
                    className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-60"
                  >
                    {submitting ? "Menyimpan..." : "Simpan Stok Masuk"}
                  </button>
                </div>
              </form>
            )}

            {currentTab === "damaged" && (
              <form
                onSubmit={(event) => void handleDamagedSubmit(event)}
                className="mt-6 grid gap-5 lg:grid-cols-12"
              >
                <div className="space-y-4 lg:col-span-7">
                  <div>
                    <label
                      htmlFor="damaged-kg"
                      className="block text-sm font-semibold text-ink"
                    >
                      Berat Telur Pecah / Susut (kg)
                    </label>
                    <input
                      id="damaged-kg"
                      type="text"
                      inputMode="decimal"
                      required
                      value={damagedKgInput}
                      onChange={(event) =>
                        setDamagedKgInput(event.target.value)
                      }
                      placeholder="Contoh: 0,5"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70"
                    />
                    <p className="mt-1 text-xs text-ink-muted">
                      Maksimal sesuai stok tersedia saat ini:{" "}
                      {formatKgNumber(product.stockInKg)} kg.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="damaged-note"
                      className="block text-sm font-semibold text-ink"
                    >
                      Keterangan Penyebab (Wajib)
                    </label>
                    <input
                      id="damaged-note"
                      type="text"
                      required
                      value={damagedNote}
                      onChange={(event) => setDamagedNote(event.target.value)}
                      placeholder="Contoh: Pecah saat bongkar peti pagi"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                    />
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-[16px] bg-red-50/70 p-5 lg:col-span-5">
                  <div>
                    <p className="text-xs font-semibold text-danger">
                      Estimasi Kerugian Susut
                    </p>
                    {damagedPreview ? (
                      <dl className="mt-3 space-y-2 text-sm tabular-nums">
                        <div className="flex justify-between">
                          <dt className="text-ink-muted">Pengurangan Stok</dt>
                          <dd className="font-semibold text-danger">
                            -{formatKgNumber(damagedPreview.damagedKg)} kg
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-ink-muted">Sisa Stok</dt>
                          <dd className="font-bold text-ink">
                            {formatStockDisplay(
                              damagedPreview.stockAfterKg,
                              product.crateWeightKg,
                            )}
                          </dd>
                        </div>
                        <div className="flex justify-between border-t border-danger/15 pt-2">
                          <dt className="font-medium text-ink">
                            Kerugian (x HPP {formatRupiah(product.latestCostPerKg)})
                          </dt>
                          <dd className="font-display text-base font-bold text-danger">
                            {formatRupiah(damagedPreview.lossAmount)}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="mt-2 text-xs text-danger">
                        Masukkan berat susut lebih dari 0 kg dan tidak melebihi
                        stok tersedia.
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !damagedPreview}
                    className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-danger px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-red-800 disabled:opacity-60"
                  >
                    {submitting
                      ? "Mencatat Susut..."
                      : "Catat Telur Pecah / Susut"}
                  </button>
                </div>
              </form>
            )}

            {currentTab === "pricing" && canEditPrices && (
              <form
                onSubmit={(event) => void handlePricingSubmit(event)}
                className="mt-6 space-y-4"
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="price-kg"
                      className="block text-sm font-semibold text-ink"
                    >
                      Harga Eceran / kg (Rp)
                    </label>
                    <input
                      id="price-kg"
                      type="text"
                      inputMode="numeric"
                      required
                      value={effectivePricePerKg}
                      onChange={(event) =>
                        setPricePerKgDraft(event.target.value)
                      }
                      placeholder="Contoh: 28000"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="price-crate"
                      className="block text-sm font-semibold text-ink"
                    >
                      Harga Grosir / Peti (Rp)
                    </label>
                    <input
                      id="price-crate"
                      type="text"
                      inputMode="numeric"
                      required
                      value={effectivePricePerCrate}
                      onChange={(event) =>
                        setPricePerCrateDraft(event.target.value)
                      }
                      placeholder="Contoh: 275000"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="min-threshold"
                      className="block text-sm font-semibold text-ink"
                    >
                      Batas Peringatan Stok Menipis (kg)
                    </label>
                    <input
                      id="min-threshold"
                      type="text"
                      inputMode="decimal"
                      required
                      value={effectiveMinThreshold}
                      onChange={(event) =>
                        setMinThresholdDraft(event.target.value)
                      }
                      placeholder="Contoh: 20"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="price-reason"
                      className="block text-sm font-semibold text-ink"
                    >
                      Alasan Perubahan Harga (Tercatat di Audit Log)
                    </label>
                    <input
                      id="price-reason"
                      type="text"
                      required
                      value={priceReasonInput}
                      onChange={(event) =>
                        setPriceReasonInput(event.target.value)
                      }
                      placeholder="Contoh: Penyesuaian harga pasar mingguan"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                    />
                  </div>

                  <label
                    htmlFor="product-available"
                    className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[8px] border border-border bg-canvas px-4 text-sm font-semibold text-ink"
                  >
                    <input
                      id="product-available"
                      type="checkbox"
                      checked={effectiveIsAvailable}
                      onChange={(event) =>
                        setIsAvailableDraft(event.target.checked)
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Tampilkan di Etalase</span>
                  </label>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-[8px] bg-primary px-6 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-60"
                  >
                    {submitting
                      ? "Menyimpan Perubahan..."
                      : "Simpan Harga & Pengaturan Stok"}
                  </button>
                </div>
              </form>
            )}

            {currentTab === "adjust" && canAdjust && (
              <form
                onSubmit={(event) => void handleAdjustSubmit(event)}
                className="mt-6 grid gap-5 lg:grid-cols-12"
              >
                <div className="space-y-4 lg:col-span-7">
                  <div>
                    <label
                      htmlFor="adjust-target"
                      className="block text-sm font-semibold text-ink"
                    >
                      Stok Aktual Hasil Hitung Fisik / Opname (kg)
                    </label>
                    <input
                      id="adjust-target"
                      type="text"
                      inputMode="decimal"
                      required
                      value={adjustTargetInput}
                      onChange={(event) =>
                        setAdjustTargetInput(event.target.value)
                      }
                      placeholder={`Stok sistem saat ini: ${formatKgNumber(product.stockInKg)} kg`}
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-muted/70"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="adjust-reason"
                      className="block text-sm font-semibold text-ink"
                    >
                      Alasan Penyesuaian Opname (Wajib, Tercatat di Audit Log)
                    </label>
                    <input
                      id="adjust-reason"
                      type="text"
                      required
                      value={adjustReasonInput}
                      onChange={(event) =>
                        setAdjustReasonInput(event.target.value)
                      }
                      placeholder="Contoh: Penyesuaian timbang fisik gudang akhir hari"
                      className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                    />
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-[16px] bg-warning-wash p-5 lg:col-span-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-warning">
                      <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Pratinjau Selisih Opname</span>
                    </div>
                    {adjustPreview ? (
                      <dl className="mt-3 space-y-2 text-sm tabular-nums">
                        <div className="flex justify-between">
                          <dt className="text-ink-muted">Stok Sistem</dt>
                          <dd className="font-medium text-ink">
                            {formatKgNumber(adjustPreview.stockBeforeKg)} kg
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-ink-muted">Selisih</dt>
                          <dd
                            className={`font-bold ${
                              adjustPreview.changeKg > 0
                                ? "text-primary"
                                : "text-danger"
                            }`}
                          >
                            {adjustPreview.changeKg > 0 ? "+" : ""}
                            {formatKgNumber(adjustPreview.changeKg)} kg
                          </dd>
                        </div>
                        <div className="flex justify-between border-t border-accent/30 pt-2">
                          <dt className="font-semibold text-ink">Stok Baru</dt>
                          <dd className="font-bold text-ink">
                            {formatStockDisplay(
                              adjustPreview.stockAfterKg,
                              product.crateWeightKg,
                            )}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="mt-2 text-xs text-warning">
                        Masukkan angka stok aktual berbeda dari stok sistem saat
                        ini ({formatKgNumber(product.stockInKg)} kg).
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !adjustPreview}
                    className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-60"
                  >
                    {submitting
                      ? "Menyimpan Opname..."
                      : "Simpan Penyesuaian Stok"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </>
      )}

      <StockLogHistory logs={logs} loading={logsLoading} error={logsError} />
    </div>
  );
}

export default function StockPage() {
  return (
    <DashboardShell allowedRoles={STAFF_ROLES}>
      <StockManagementContent />
    </DashboardShell>
  );
}
