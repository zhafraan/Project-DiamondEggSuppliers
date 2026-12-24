"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MessageCircle,
  RotateCcw,
} from "lucide-react";
import {
  buildReceiptWhatsappMessage,
  getPaymentMethodLabel,
} from "@/lib/domain/orders";
import { buildWhatsappUrl, isValidIndonesianPhone } from "@/lib/domain/phone";
import { formatRupiah } from "@/lib/domain/pricing";
import { formatKgNumber } from "@/lib/domain/stock";
import { markReceiptSentToCustomer } from "@/lib/firebase/receipt-service";
import { downloadReceiptPdf } from "@/lib/receipt/pdf";
import type { CreatePosTransactionResult } from "@/lib/firebase/order-service";
import type { StoreSettings, UserRole } from "@/types/domain";

interface PosReceiptPanelProps {
  result: CreatePosTransactionResult;
  storeSettings: StoreSettings | null;
  actorRole: UserRole;
  onStartNewTransaction: () => void;
}

export function PosReceiptPanel({
  result,
  storeSettings,
  actorRole,
  onStartNewTransaction,
}: PosReceiptPanelProps) {
  const { receipt, order, cashReceived, cashChange } = result;
  const [waPhoneInput, setWaPhoneInput] = useState(receipt.customerPhone || "");
  const [waError, setWaError] = useState<string | null>(null);
  const [waSent, setWaSent] = useState(receipt.sentToCustomer);

  const receiptPath = `/nota/${receipt.id}?token=${encodeURIComponent(receipt.accessToken)}`;

  function handleDownloadPdf() {
    downloadReceiptPdf(receipt, storeSettings);
  }

  async function handleSendWhatsapp() {
    setWaError(null);
    const target = waPhoneInput.trim();
    if (!target || !isValidIndonesianPhone(target)) {
      setWaError(
        "Masukkan nomor WhatsApp pelanggan yang valid (contoh: 081234567890) untuk mengirim nota.",
      );
      return;
    }

    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const receiptUrl = `${origin}${receiptPath}`;
    const message = buildReceiptWhatsappMessage(
      receipt,
      receiptUrl,
      storeSettings?.storeName || "Diamond Egg Suppliers",
    );
    const url = buildWhatsappUrl(target, message);
    window.open(url, "_blank", "noopener,noreferrer");

    try {
      await markReceiptSentToCustomer(receipt.id, actorRole);
      setWaSent(true);
    } catch {
      // Tetap lanjutkan pengiriman WA meski flag sentToCustomer gagal diperbarui saat sinyal lambat
    }
  }

  return (
    <section
      aria-label="Ringkasan transaksi kasir berhasil"
      className="rounded-[24px] border border-primary/25 bg-surface p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle text-primary">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-primary">
              Transaksi Kios Tersimpan &amp; Stok Terpotong
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-bold text-ink">
              Nota Digital Siap Dikirim
            </h2>
            <p className="mt-1 font-mono text-xs text-ink-muted">
              {receipt.receiptNumber} · {order.orderNumber}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onStartNewTransaction}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Transaksi Baru</span>
        </button>
      </div>

      <dl className="mt-6 grid gap-4 rounded-[16px] bg-canvas p-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-ink-muted">Total Belanja</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
            {formatRupiah(receipt.totalAmount)}
          </dd>
          <p className="mt-0.5 text-xs text-ink-muted">
            {formatKgNumber(receipt.totalWeightKg)} kg ·{" "}
            {getPaymentMethodLabel(receipt.paymentMethod)}
          </p>
        </div>

        {receipt.paymentMethod === "cash" ? (
          <>
            <div>
              <dt className="text-xs text-ink-muted">Uang Diterima</dt>
              <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
                {formatRupiah(cashReceived)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Kembalian</dt>
              <dd className="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
                {formatRupiah(cashChange)}
              </dd>
            </div>
          </>
        ) : (
          <div className="sm:col-span-2">
            <dt className="text-xs text-ink-muted">Status Pembayaran</dt>
            <dd className="mt-1 font-display text-xl font-bold text-primary">
              Lunas ({getPaymentMethodLabel(receipt.paymentMethod)})
            </dd>
            <p className="mt-0.5 text-xs text-ink-muted">
              Omzet otomatis masuk ke rekap harian dan bulanan.
            </p>
          </div>
        )}
      </dl>

      <div className="mt-6 grid gap-4 border-t border-border pt-5 md:grid-cols-12 md:items-end">
        <div className="md:col-span-5">
          <label
            htmlFor="pos-wa-phone"
            className="block text-xs font-semibold text-ink"
          >
            Nomor WhatsApp Pelanggan (untuk kirim nota)
          </label>
          <input
            id="pos-wa-phone"
            type="tel"
            inputMode="tel"
            value={waPhoneInput}
            onChange={(event) => {
              setWaPhoneInput(event.target.value);
              setWaError(null);
            }}
            placeholder="Contoh: 081234567890"
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
          />
          {waError && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {waError}
            </p>
          )}
          {waSent && !waError && (
            <p className="mt-1.5 text-xs font-medium text-primary">
              Tautan nota WhatsApp telah dibuka dan ditandai terkirim.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5 md:col-span-7 md:justify-end">
          <button
            type="button"
            onClick={() => void handleSendWhatsapp()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[8px] bg-accent px-4 text-sm font-semibold text-deep-dark shadow-[var(--shadow-control)] transition-colors hover:bg-accent/90 sm:flex-none"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Kirim via WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle sm:flex-none"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Unduh Nota PDF</span>
          </button>

          <Link
            href={receiptPath}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-primary transition-colors hover:bg-surface-subtle"
          >
            <span>Buka Nota</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
