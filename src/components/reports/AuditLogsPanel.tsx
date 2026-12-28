"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, ShieldAlert } from "lucide-react";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  getOrderChannelLabel,
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "@/lib/domain/orders";
import { formatRupiah } from "@/lib/domain/pricing";
import {
  AUDIT_ACTION_LABELS,
  filterAuditLogs,
  getAuditActionLabel,
} from "@/lib/domain/reports";
import { getRoleLabel } from "@/lib/domain/roles";
import { formatKgNumber } from "@/lib/domain/stock";
import { subscribeAuditLogs } from "@/lib/firebase/reports-service";
import type {
  AuditLog,
  OrderChannel,
  OrderStatus,
  PaymentStatus,
  UserRole,
} from "@/types/domain";

const TARGET_COLLECTION_LABELS: Record<string, string> = {
  products: "Produk dan Stok",
  orders: "Pesanan",
  settings: "Pengaturan Toko",
  users: "Pengguna",
};

const AUDIT_FIELD_LABELS: Record<string, string> = {
  pricePerKg: "Harga Eceran per kg",
  pricePerCrate: "Harga Grosir per peti",
  minStockThresholdKg: "Batas Stok Menipis",
  isAvailable: "Tampil di Etalase",
  stockInKg: "Stok",
  changeKg: "Selisih Stok",
  restoredStockKg: "Stok Dikembalikan",
  orderNumber: "Nomor Pesanan",
  channel: "Kanal",
  orderStatus: "Status Pesanan",
  paymentStatus: "Status Pembayaran",
  deliveryFee: "Ongkos Kirim",
  totalAmount: "Total Pembayaran",
  totalWeightKg: "Total Berat",
  storeName: "Nama Toko",
  storeAddress: "Alamat Kios",
  storeWhatsapp: "WhatsApp Toko",
  defaultDeliveryFee: "Ongkos Kirim Standar",
  freeDeliveryMinKg: "Minimal Gratis Ongkos Kirim",
  allowManualDeliveryFee: "Ongkos Kirim Manual",
  bankName: "Nama Bank",
  bankAccountNumber: "Nomor Rekening",
  bankAccountHolder: "Atas Nama Rekening",
  qrisImageUrl: "Tautan QRIS",
  role: "Peran",
  isActive: "Status Aktif",
};

const RUPIAH_FIELDS = new Set([
  "pricePerKg",
  "pricePerCrate",
  "deliveryFee",
  "totalAmount",
  "defaultDeliveryFee",
]);

const KG_FIELDS = new Set([
  "minStockThresholdKg",
  "stockInKg",
  "changeKg",
  "restoredStockKg",
  "totalWeightKg",
  "freeDeliveryMinKg",
]);

function formatAuditEntryValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "Kosong";
  }
  if (typeof value === "boolean") {
    return value ? "Ya" : "Tidak";
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (RUPIAH_FIELDS.has(key)) {
      return formatRupiah(value);
    }
    if (KG_FIELDS.has(key)) {
      return `${formatKgNumber(value)} kg`;
    }
    return String(value);
  }
  if (typeof value === "string") {
    if (key === "role" && ["owner", "admin", "karyawan", "customer"].includes(value)) {
      return getRoleLabel(value as UserRole);
    }
    if (key === "channel" && (value === "kios_pos" || value === "online")) {
      return getOrderChannelLabel(value as OrderChannel);
    }
    if (
      key === "orderStatus" &&
      ["confirmed", "processing", "ready", "out_for_delivery", "completed", "cancelled"].includes(value)
    ) {
      return getOrderStatusLabel(value as OrderStatus);
    }
    if (
      key === "paymentStatus" &&
      ["pending", "paid", "voided"].includes(value)
    ) {
      return getPaymentStatusLabel(value as PaymentStatus);
    }
    return value;
  }
  return JSON.stringify(value);
}

function formatReadableAuditSnapshot(
  data: Record<string, unknown> | undefined,
): string {
  if (!data || typeof data !== "object") {
    return "-";
  }
  const entries = Object.entries(data);
  if (entries.length === 0) {
    return "-";
  }
  return entries
    .map(([key, value]) => {
      const label = AUDIT_FIELD_LABELS[key] ?? key;
      return `${label}: ${formatAuditEntryValue(key, value)}`;
    })
    .join(" · ");
}

function getActionBadgeClass(action: string): string {
  if (action === "VOID_ORDER") {
    return "bg-red-100 text-danger";
  }
  if (
    action === "UPDATE_PRODUCT_PRICING" ||
    action === "ADJUST_DELIVERY_FEE"
  ) {
    return "bg-warning-wash text-warning";
  }
  return "bg-surface-subtle text-primary";
}

export function AuditLogsPanel() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const unsubscribe = subscribeAuditLogs(
      100,
      (nextLogs) => {
        setLogs(nextLogs);
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  const filteredLogs = useMemo(
    () => filterAuditLogs(logs, actionFilter, searchQuery),
    [logs, actionFilter, searchQuery],
  );

  const actionKeys = Object.keys(AUDIT_ACTION_LABELS);

  return (
    <section
      aria-label="Riwayat aktivitas"
      className="rounded-[20px] border border-border bg-surface p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Riwayat Aktivitas
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Catatan perubahan penting meliputi pembatalan transaksi, perubahan
            harga jual, stok opname, penyesuaian ongkos kirim, perubahan
            pengguna, dan pengaturan toko.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary tabular-nums">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{filteredLogs.length} catatan</span>
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <label
            htmlFor="audit-search"
            className="block text-xs font-semibold text-ink-muted"
          >
            Cari alasan atau jenis aktivitas
          </label>
          <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="audit-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Contoh: pembatalan, harga, ongkos kirim..."
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-3.5 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>
        </div>

        <div className="w-full lg:max-w-xs">
          <label
            htmlFor="audit-action-filter"
            className="block text-xs font-semibold text-ink-muted"
          >
            Filter jenis aktivitas
          </label>
          <select
            id="audit-action-filter"
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-ink"
          >
            <option value="all">Semua Aktivitas ({logs.length})</option>
            {actionKeys.map((key) => {
              const count = logs.filter((l) => l.action === key).length;
              return (
                <option key={key} value={key}>
                  {getAuditActionLabel(key)} ({count})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {loading && (
        <div
          role="status"
          className="py-12 text-center text-sm text-ink-muted"
        >
          Memuat riwayat aktivitas...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-danger/30 bg-red-50 p-4 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {!loading && !error && logs.length === 0 && (
        <div className="mt-4 rounded-[16px] bg-canvas p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            Belum ada riwayat aktivitas
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Setiap pembatalan transaksi, perubahan harga, stok opname,
            penyesuaian ongkos kirim, atau perubahan pengaturan akan tercatat di
            sini.
          </p>
        </div>
      )}

      {!loading && !error && logs.length > 0 && filteredLogs.length === 0 && (
        <div className="mt-4 rounded-[16px] bg-canvas p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            Tidak ada catatan yang sesuai dengan filter
          </p>
          <button
            type="button"
            onClick={() => {
              setActionFilter("all");
              setSearchQuery("");
            }}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            Atur Ulang Filter
          </button>
        </div>
      )}

      {!loading && !error && filteredLogs.length > 0 && (
        <div className="mt-5 space-y-3">
          {filteredLogs.map((log) => (
            <article
              key={log.id}
              className="rounded-[16px] border border-border bg-canvas/35 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getActionBadgeClass(log.action)}`}
                  >
                    {getAuditActionLabel(log.action)}
                  </span>
                  <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink">
                    {getRoleLabel(log.actorRole)}
                  </span>
                </div>
                <p className="font-mono text-xs text-ink-muted">
                  {formatIndonesianDateTime(log.createdAt)} WIB
                </p>
              </div>

              {log.reason && (
                <p className="mt-2.5 text-sm font-medium text-ink">
                  Alasan: {log.reason}
                </p>
              )}

              <p className="mt-1 text-xs text-ink-muted">
                Bagian:{" "}
                {TARGET_COLLECTION_LABELS[log.targetCollection] ??
                  log.targetCollection}
              </p>

              {(log.beforeData || log.afterData) && (
                <dl className="mt-3 grid gap-2 rounded-[12px] border border-border bg-surface p-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-ink-muted">Sebelum</dt>
                    <dd className="mt-0.5 break-words text-xs leading-relaxed text-ink">
                      {formatReadableAuditSnapshot(log.beforeData)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-primary">Sesudah</dt>
                    <dd className="mt-0.5 break-words text-xs leading-relaxed text-ink">
                      {formatReadableAuditSnapshot(log.afterData)}
                    </dd>
                  </div>
                </dl>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
