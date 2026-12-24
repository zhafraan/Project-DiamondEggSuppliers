"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Ban, Truck, X } from "lucide-react";
import { formatRupiah } from "@/lib/domain/pricing";
import { parseWholeNumberInput } from "@/lib/domain/stock";
import type { Order } from "@/types/domain";

interface AdjustDeliveryFeeModalProps {
  order: Order | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (orderId: string, nextFee: number, reason: string) => Promise<void>;
}

export function AdjustDeliveryFeeModal({
  order,
  busy,
  error,
  onClose,
  onConfirm,
}: AdjustDeliveryFeeModalProps) {
  const [feeInput, setFeeInput] = useState(
    order ? String(order.deliveryFee) : "0",
  );
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [order, busy, onClose]);

  if (!order) return null;

  const parsedFee = parseWholeNumberInput(feeInput.replace(/[.,]/g, ""));
  const previewTotal =
    parsedFee !== null ? order.subtotalAmount + parsedFee : order.totalAmount;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order) return;
    setLocalError(null);
    if (parsedFee === null || parsedFee < 0) {
      setLocalError("Masukkan nominal ongkos kirim berupa angka >= 0.");
      return;
    }
    if (reason.trim().length < 3) {
      setLocalError("Alasan perubahan ongkir wajib diisi minimal 3 karakter.");
      return;
    }
    await onConfirm(order.id, parsedFee, reason.trim());
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adjust-fee-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
    >
      <div className="w-full max-w-md rounded-[24px] border border-border bg-surface p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-surface-subtle text-primary">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="adjust-fee-title"
                className="font-display text-lg font-bold text-ink"
              >
                Sesuaikan Ongkir Manual
              </h2>
              <p className="font-mono text-xs text-ink-muted">
                {order.orderNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup dialog"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4">
          <div className="rounded-[12px] bg-canvas p-3.5 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Subtotal Telur</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatRupiah(order.subtotalAmount)}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-ink-muted">Ongkir Sebelumnya</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatRupiah(order.deliveryFee)}
              </span>
            </div>
            <div className="mt-1.5 flex justify-between border-t border-border pt-1.5">
              <span className="font-semibold text-ink">Total Baru</span>
              <span className="font-display text-sm font-bold text-primary tabular-nums">
                {formatRupiah(previewTotal)}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="manual-delivery-fee"
              className="block text-xs font-semibold text-ink"
            >
              Ongkos Kirim Baru (Rp)
            </label>
            <input
              id="manual-delivery-fee"
              type="text"
              inputMode="numeric"
              required
              value={feeInput}
              onChange={(event) => setFeeInput(event.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-display text-base font-bold text-ink tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="manual-delivery-reason"
              className="block text-xs font-semibold text-ink"
            >
              Alasan Perubahan (Tercatat ke Audit Log)
            </label>
            <input
              id="manual-delivery-reason"
              type="text"
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Contoh: Jarak pengantaran luar zona flat"
              className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>

          {(localError || error) && (
            <p
              role="alert"
              className="rounded-[10px] border border-danger/30 bg-red-50 p-3 text-xs font-medium text-danger"
            >
              {localError || error}
            </p>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {busy ? "Menyimpan..." : "Simpan Ongkir Baru"}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface VoidOrderModalProps {
  order: Order | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (orderId: string, reason: string) => Promise<void>;
}

export function VoidOrderModal({
  order,
  busy,
  error,
  onClose,
  onConfirm,
}: VoidOrderModalProps) {
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [order, busy, onClose]);

  if (!order) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order) return;
    setLocalError(null);
    if (reason.trim().length < 5) {
      setLocalError("Alasan Void/pembatalan wajib diisi minimal 5 karakter.");
      return;
    }
    await onConfirm(order.id, reason.trim());
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="void-order-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
    >
      <div className="w-full max-w-md rounded-[24px] border border-danger/30 bg-surface p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-red-50 text-danger">
              <Ban className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="void-order-title"
                className="font-display text-lg font-bold text-ink"
              >
                Void / Batalkan Transaksi
              </h2>
              <p className="font-mono text-xs text-ink-muted">
                {order.orderNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup dialog"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-[12px] bg-warning-wash p-3.5 text-xs text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Aksi ini mengembalikan stok sebesar{" "}
            <strong>{order.totalWeightKg} kg</strong> ke gudang secara atomik
            {order.paymentStatus === "paid"
              ? `, mengoreksi rekap penjualan sebesar ${formatRupiah(order.totalAmount)},`
              : ""}
            {" "}dan mencatat jejak permanen ke Audit Log.
          </p>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="void-order-reason"
              className="block text-xs font-semibold text-ink"
            >
              Alasan Wajib Void / Pembatalan
            </label>
            <textarea
              id="void-order-reason"
              rows={3}
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Contoh: Pembeli membatalkan pesanan sebelum diantar kurir"
              className="mt-1.5 w-full rounded-[8px] border border-border bg-surface p-3 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>

          {(localError || error) && (
            <p
              role="alert"
              className="rounded-[10px] border border-danger/30 bg-red-50 p-3 text-xs font-medium text-danger"
            >
              {localError || error}
            </p>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] bg-danger px-4 text-sm font-semibold text-white hover:bg-danger/90 disabled:opacity-50"
            >
              {busy ? "Memproses Void..." : "Konfirmasi Void Transaksi"}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
