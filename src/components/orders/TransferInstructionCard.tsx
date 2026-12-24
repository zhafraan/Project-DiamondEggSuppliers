"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  MessageCircle,
  QrCode,
  Building2,
} from "lucide-react";
import { buildTransferProofWhatsappMessage } from "@/lib/domain/orders";
import { buildWhatsappUrl, isValidIndonesianPhone } from "@/lib/domain/phone";
import { formatRupiah } from "@/lib/domain/pricing";
import type { Order, StoreSettings } from "@/types/domain";

interface TransferInstructionCardProps {
  order: Pick<
    Order,
    | "orderNumber"
    | "customerName"
    | "totalAmount"
    | "paymentMethod"
    | "totalWeightKg"
  >;
  storeSettings: StoreSettings | null;
}

export function TransferInstructionCard({
  order,
  storeSettings,
}: TransferInstructionCardProps) {
  const [copied, setCopied] = useState(false);
  const [failedQrisUrl, setFailedQrisUrl] = useState<string | null>(null);

  const bankName = storeSettings?.bankName?.trim() || "";
  const accountNumber = storeSettings?.bankAccountNumber?.trim() || "";
  const accountHolder =
    storeSettings?.bankAccountHolder?.trim() ||
    storeSettings?.storeName ||
    "Diamond Egg Suppliers";
  const qrisUrl = storeSettings?.qrisImageUrl?.trim() || "";
  const storeWa = storeSettings?.storeWhatsapp?.trim() || "";
  const hasValidStoreWa = Boolean(storeWa && isValidIndonesianPhone(storeWa));

  async function handleCopyAccount() {
    if (!accountNumber || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  const waUrl = hasValidStoreWa
    ? buildWhatsappUrl(
        storeWa,
        buildTransferProofWhatsappMessage(
          order,
          storeSettings?.storeName || "Diamond Egg Suppliers",
        ),
      )
    : null;

  return (
    <div className="rounded-[20px] border border-primary/25 bg-surface-subtle/50 p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-primary text-white">
          {order.paymentMethod === "qris_store" ? (
            <QrCode className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Building2 className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div>
          <h3 className="font-display text-lg font-bold text-ink">
            Instruksi Pembayaran{" "}
            {order.paymentMethod === "qris_store"
              ? "QRIS Toko"
              : "Transfer Bank"}
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Total yang dibayarkan:{" "}
            <span className="font-display text-sm font-bold text-primary tabular-nums">
              {formatRupiah(order.totalAmount)}
            </span>{" "}
            (tanpa biaya tambahan). Kirim bukti pembayaran melalui WhatsApp agar
            staff segera menandai lunas.
          </p>
        </div>
      </div>

      {order.paymentMethod === "transfer" && (
        <div className="mt-4 rounded-[14px] border border-border bg-surface p-4">
          {accountNumber ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-ink-muted">
                  {bankName || "Rekening Bank Toko"} · a.n. {accountHolder}
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
                  {accountNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyAccount()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-border bg-canvas px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span className="text-primary">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Salin No. Rek</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-warning">
              Nomor rekening toko belum dilengkapi di pengaturan{" "}
              <code className="font-mono">settings/store_config</code>. Silakan
              konfirmasi nomor rekening langsung melalui WhatsApp toko.
            </p>
          )}
        </div>
      )}

      {order.paymentMethod === "qris_store" && (
        <div className="mt-4 rounded-[14px] border border-border bg-surface p-4">
          {qrisUrl && failedQrisUrl !== qrisUrl ? (
            <div className="flex flex-col items-center gap-3 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrisUrl}
                alt={`QRIS ${storeSettings?.storeName || "Diamond Egg Suppliers"}`}
                width={220}
                height={220}
                onError={() => setFailedQrisUrl(qrisUrl)}
                className="h-56 w-56 rounded-[12px] border border-border bg-white p-2 object-contain"
              />
              <p className="text-xs text-ink-muted">
                Scan QRIS toko di atas sebesar{" "}
                <strong className="text-ink">
                  {formatRupiah(order.totalAmount)}
                </strong>
                .
              </p>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-warning">
              {qrisUrl
                ? "Gambar QRIS toko gagal dimuat dari tautan pengaturan. Gunakan transfer bank di bawah atau minta QRIS melalui tombol WhatsApp."
                : "Gambar QRIS toko belum ditambahkan di "}
              {!qrisUrl && (
                <>
                  <code className="font-mono">settings/store_config</code>.
                  Silakan minta QRIS atau rekening melalui tombol WhatsApp di
                  bawah.
                </>
              )}
            </p>
          )}

          {accountNumber && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <p className="text-xs text-ink-muted">
                Alternatif Transfer {bankName}:{" "}
                <span className="font-mono font-semibold text-ink">
                  {accountNumber}
                </span>
              </p>
              <button
                type="button"
                onClick={() => void handleCopyAccount()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-subtle"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span className="text-primary">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Salin No. Rek</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {waUrl ? (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-accent px-5 text-sm font-semibold text-deep-dark shadow-[var(--shadow-control)] transition-colors hover:bg-accent/90"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Kirim Bukti via WA</span>
          </a>
        ) : (
          <p className="text-xs text-ink-muted">
            Nomor WhatsApp toko belum diisi pada{" "}
            <code className="font-mono">settings/store_config</code> untuk
            tautan kirim bukti otomatis.
          </p>
        )}
      </div>
    </div>
  );
}
