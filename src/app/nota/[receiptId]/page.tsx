"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Lock,
  MessageCircle,
  Printer,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  buildReceiptWhatsappMessage,
  getOrderChannelLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from "@/lib/domain/orders";
import { buildWhatsappUrl, isValidIndonesianPhone } from "@/lib/domain/phone";
import { formatRupiah } from "@/lib/domain/pricing";
import { isStaffRole } from "@/lib/domain/roles";
import { formatKgNumber } from "@/lib/domain/stock";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import {
  getReceiptById,
  markReceiptSentToCustomer,
} from "@/lib/firebase/receipt-service";
import { getStoreSettingsOnce } from "@/lib/firebase/settings-service";
import { downloadReceiptPdf } from "@/lib/receipt/pdf";
import type { Receipt, StoreSettings } from "@/types/domain";

function ReceiptDetailInner() {
  const params = useParams<{ receiptId: string }>();
  const searchParams = useSearchParams();
  const { profile, loading: authLoading, isDemoMode } = useAuth();

  const receiptId = typeof params.receiptId === "string" ? params.receiptId : "";
  const tokenParam = searchParams.get("token")?.trim() ?? "";
  const clientReady = isFirebaseClientConfigured() || isDemoMode;

  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null,
  );
  const [loading, setLoading] = useState<boolean>(clientReady);
  const [error, setError] = useState<string | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [waPhoneOverride, setWaPhoneOverride] = useState("");
  const [waError, setWaError] = useState<string | null>(null);
  const [waSentNotice, setWaSentNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!clientReady || !receiptId) {
      return;
    }

    let cancelled = false;
    async function fetchReceipt() {
      setLoading(true);
      setError(null);
      try {
        const [receiptData, settingsData] = await Promise.all([
          getReceiptById(receiptId),
          getStoreSettingsOnce().catch(() => null),
        ]);
        if (cancelled) return;
        setReceipt(receiptData);
        setStoreSettings(settingsData);
        if (receiptData?.customerPhone) {
          setWaPhoneOverride(receiptData.customerPhone);
        }
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat dokumen nota digital.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchReceipt();
    return () => {
      cancelled = true;
    };
  }, [clientReady, receiptId]);

  const isActiveStaff = Boolean(
    profile && isStaffRole(profile.role) && profile.isActive,
  );
  const isReceiptOwner = Boolean(
    profile && receipt && receipt.customerId && profile.id === receipt.customerId,
  );
  const hasValidToken = Boolean(
    receipt && tokenParam && receipt.accessToken && tokenParam === receipt.accessToken,
  );
  const isAuthorized = Boolean(
    receipt && (hasValidToken || isActiveStaff || isReceiptOwner),
  );

  const subtotalProducts = receipt
    ? receipt.itemsSnapshot.reduce((acc, item) => acc + item.subtotal, 0)
    : 0;

  function getShareableReceiptUrl(): string {
    if (!receipt) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/nota/${receipt.id}?token=${encodeURIComponent(receipt.accessToken)}`;
  }

  async function handleCopyLink() {
    const url = getShareableReceiptUrl();
    if (!url || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleSendWhatsapp() {
    if (!receipt) return;
    setWaError(null);
    setWaSentNotice(null);

    const targetPhone = (waPhoneOverride || receipt.customerPhone || "").trim();
    if (!targetPhone || !isValidIndonesianPhone(targetPhone)) {
      setWaError(
        "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890) untuk mengirim nota.",
      );
      return;
    }

    const receiptUrl = getShareableReceiptUrl();
    const message = buildReceiptWhatsappMessage(
      receipt,
      receiptUrl,
      storeSettings?.storeName || "Diamond Egg Suppliers",
    );
    const waUrl = buildWhatsappUrl(targetPhone, message);
    window.open(waUrl, "_blank", "noopener,noreferrer");

    if (isActiveStaff && profile) {
      try {
        const sentAt = await markReceiptSentToCustomer(receipt.id, profile.role);
        if (sentAt) {
          setReceipt((prev) =>
            prev ? { ...prev, sentToCustomer: true, sentAt } : prev,
          );
          setWaSentNotice("Tautan nota WhatsApp dibuka dan ditandai terkirim.");
        }
      } catch {
        setWaSentNotice("Tautan nota WhatsApp berhasil dibuka.");
      }
    } else {
      setWaSentNotice("Tautan nota WhatsApp berhasil dibuka.");
    }
  }

  if (!clientReady) {
    return (
      <div className="mx-auto max-w-lg rounded-[24px] border border-border bg-surface p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-ink">
          Layanan Nota Belum Tersedia
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Silakan masuk terlebih dahulu untuk melihat nota digital.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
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
    );
  }

  if (loading || (authLoading && !hasValidToken)) {
    return (
      <div
        role="status"
        className="mx-auto max-w-lg rounded-[24px] border border-border bg-surface p-8 text-center"
      >
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
        <p className="mt-4 text-sm font-medium text-ink">
          Memuat nota digital...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-lg rounded-[24px] border border-danger/30 bg-surface p-6 sm:p-8"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-red-50 text-danger">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-ink">
          Gagal Memuat Nota
        </h1>
        <p className="mt-2 text-sm text-ink-muted">{error}</p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="mx-auto max-w-lg rounded-[24px] border border-border bg-surface p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-ink">
          Nota Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Pastikan tautan nota yang Anda buka sudah benar dan lengkap.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Kembali ke Etalase
        </Link>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-lg rounded-[24px] border border-border bg-surface p-6 sm:p-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-warning-wash text-warning">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-ink">
          Akses Nota Terbatas
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Nota digital ini hanya dapat dibuka melalui tautan resmi dari WhatsApp
          toko, atau dengan masuk menggunakan akun pemilik nota.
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
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Bar Aksi (Disembunyikan saat Cetak) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={isActiveStaff ? "/dashboard/pesanan" : "/riwayat"}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{isActiveStaff ? "Kembali ke Pesanan" : "Riwayat Pesanan"}</span>
        </Link>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadReceiptPdf(receipt, storeSettings)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Unduh PDF</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle"
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="text-primary">Tautan Disalin</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Salin Tautan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Dokumen Nota Digital */}
      <article className="overflow-hidden rounded-[24px] border border-border bg-surface print:rounded-none print:border-0">
        {/* Kop Nota */}
        <header className="flex flex-col justify-between gap-4 bg-deep-dark px-6 py-6 text-canvas sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-4">
            <Image
              src="/images/diamond-egg-lockup.jpg"
              alt={storeSettings?.storeName || "Diamond Egg Suppliers"}
              width={148}
              height={56}
              className="h-12 w-auto rounded-[8px]"
            />
            <div>
              <p className="font-display text-lg font-bold text-white">
                {storeSettings?.storeName || "Diamond Egg Suppliers"}
              </p>
              {storeSettings?.storeAddress && (
                <p className="text-xs text-ink-dark-muted">
                  {storeSettings.storeAddress}
                </p>
              )}
              {storeSettings?.storeWhatsapp && (
                <p className="font-mono text-xs text-surface-subtle">
                  WhatsApp: +{storeSettings.storeWhatsapp}
                </p>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              Nota Digital
            </p>
            <h1 className="mt-0.5 font-mono text-lg font-bold text-white">
              {receipt.receiptNumber}
            </h1>
            <p className="mt-1 text-xs text-ink-dark-muted">
              {formatIndonesianDateTime(receipt.createdAt)} WIB
            </p>
          </div>
        </header>

        <div className="p-6 sm:p-8">
          {/* Status & Identitas */}
          <div className="grid gap-4 border-b border-border pb-6 sm:grid-cols-2">
            <dl className="space-y-1.5 text-sm">
              <div>
                <dt className="text-xs text-ink-muted">Pelanggan</dt>
                <dd className="font-semibold text-ink">
                  {receipt.customerName || "Pelanggan Kios"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Nomor WhatsApp</dt>
                <dd className="font-mono text-xs font-medium text-ink">
                  {receipt.customerPhone ? `+${receipt.customerPhone}` : "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Diterbitkan oleh</dt>
                <dd className="text-xs font-medium text-ink">
                  {receipt.issuedBy}
                </dd>
              </div>
            </dl>

            <dl className="space-y-1.5 text-sm sm:text-right">
              <div>
                <dt className="text-xs text-ink-muted">Kanal Transaksi</dt>
                <dd className="font-semibold text-ink">
                  {getOrderChannelLabel(receipt.channel)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Metode Pembayaran</dt>
                <dd className="font-semibold text-ink">
                  {getPaymentMethodLabel(receipt.paymentMethod)}
                </dd>
              </div>
              <div className="pt-1">
                <dt className="sr-only">Status Pembayaran</dt>
                <dd>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                      receipt.paymentStatus === "paid"
                        ? "bg-surface-subtle text-primary"
                        : receipt.paymentStatus === "voided"
                          ? "bg-red-100 text-danger"
                          : "bg-warning-wash text-warning"
                    }`}
                  >
                    {getPaymentStatusLabel(receipt.paymentStatus)}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          {/* Tabel Item */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-canvas text-xs font-semibold text-ink-muted">
                  <th scope="col" className="rounded-l-[8px] px-3 py-2.5">
                    Produk
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Jumlah
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Berat
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Harga Satuan
                  </th>
                  <th
                    scope="col"
                    className="rounded-r-[8px] px-3 py-2.5 text-right"
                  >
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {receipt.itemsSnapshot.map((item, idx) => (
                  <tr key={`${receipt.id}-row-${idx}`}>
                    <td className="px-3 py-3 font-semibold text-ink">
                      {item.name}
                    </td>
                    <td className="px-3 py-3 text-ink tabular-nums">
                      {item.unitType === "crate"
                        ? `${item.qty} peti`
                        : `${formatKgNumber(item.qty)} kg`}
                    </td>
                    <td className="px-3 py-3 text-right text-ink-muted tabular-nums">
                      {formatKgNumber(item.weightKg)} kg
                    </td>
                    <td className="px-3 py-3 text-right text-ink-muted tabular-nums">
                      {formatRupiah(item.unitPrice)}/
                      {item.unitType === "crate" ? "peti" : "kg"}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-ink tabular-nums">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Total */}
          <div className="mt-6 flex justify-end">
            <dl className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Total Berat</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {formatKgNumber(receipt.totalWeightKg)} kg
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Subtotal Produk</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {formatRupiah(subtotalProducts)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Ongkos Kirim</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {formatRupiah(receipt.deliveryFee)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t-2 border-primary pt-2.5">
                <dt className="font-semibold text-ink">Total Pembayaran</dt>
                <dd className="font-display text-2xl font-bold text-primary tabular-nums">
                  {formatRupiah(receipt.totalAmount)}
                </dd>
              </div>
            </dl>
          </div>

          {receipt.paymentStatus === "voided" && (
            <div className="mt-6 rounded-[12px] border border-danger/30 bg-red-50 p-4 text-xs font-semibold text-danger">
              Nota ini telah dibatalkan oleh pengelola toko dan stok telah
              dikembalikan.
            </div>
          )}

          <footer className="mt-8 border-t border-border pt-4 text-xs text-ink-muted">
            <p>
              Terima kasih telah berbelanja di{" "}
              {storeSettings?.storeName || "Diamond Egg Suppliers"}. Standar
              grosir: 1 peti = 10 kg.
            </p>
          </footer>
        </div>
      </article>

      {/* Panel Kirim WhatsApp (Disembunyikan saat Cetak) */}
      <section
        aria-label="Kirim nota melalui WhatsApp"
        className="rounded-[20px] border border-border bg-surface p-5 print:hidden sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="receipt-wa-phone"
              className="block text-xs font-semibold text-ink"
            >
              Kirim Nota ke WhatsApp (Nomor Tujuan)
            </label>
            <input
              id="receipt-wa-phone"
              type="tel"
              inputMode="tel"
              value={waPhoneOverride}
              onChange={(event) => {
                setWaPhoneOverride(event.target.value);
                setWaError(null);
              }}
              placeholder="Contoh: 081234567890"
              className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleSendWhatsapp()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-accent px-5 text-sm font-semibold text-deep-dark shadow-[var(--shadow-control)] transition-colors hover:bg-accent/90"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Kirim melalui WhatsApp</span>
          </button>
        </div>

        {waError && (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            {waError}
          </p>
        )}
        {waSentNotice && (
          <p role="status" className="mt-2 text-xs font-medium text-primary">
            {waSentNotice}
          </p>
        )}
        {receipt.sentToCustomer && receipt.sentAt && !waSentNotice && (
          <p className="mt-2 text-xs text-ink-muted">
            Terakhir dikirim ke pelanggan pada{" "}
            {formatIndonesianDateTime(receipt.sentAt)} WIB.
          </p>
        )}
      </section>
    </div>
  );
}

export default function ReceiptPage() {
  return (
    <div className="min-h-screen bg-canvas px-4 py-6 text-ink print:bg-white print:p-0 sm:px-6 sm:py-10">
      <main id="main-content">
        <Suspense
          fallback={
            <div
              role="status"
              className="mx-auto max-w-lg rounded-[24px] border border-border bg-surface p-8 text-center text-sm text-ink-muted"
            >
              Memuat halaman nota digital...
            </div>
          }
        >
          <ReceiptDetailInner />
        </Suspense>
      </main>
    </div>
  );
}
