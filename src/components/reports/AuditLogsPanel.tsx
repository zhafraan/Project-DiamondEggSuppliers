"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, ShieldAlert } from "lucide-react";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  AUDIT_ACTION_LABELS,
  filterAuditLogs,
  formatAuditSnapshotSummary,
  getAuditActionLabel,
} from "@/lib/domain/reports";
import { getRoleLabel } from "@/lib/domain/roles";
import { subscribeAuditLogs } from "@/lib/firebase/reports-service";
import type { AuditLog } from "@/types/domain";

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
      aria-label="Log sensitif audit"
      className="rounded-[20px] border border-border bg-surface p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Log Sensitif (Audit Trail)
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Rekaman permanen (append-only) untuk aksi Void transaksi, ubah
            harga jual, opname stok, penyesuaian ongkir manual, perubahan role
            user, dan perubahan pengaturan toko.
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
            Cari alasan, koleksi target, atau ID aktor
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
              placeholder="Contoh: Void, harga, ongkir..."
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-3.5 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>
        </div>

        <div className="w-full lg:max-w-xs">
          <label
            htmlFor="audit-action-filter"
            className="block text-xs font-semibold text-ink-muted"
          >
            Filter jenis aksi
          </label>
          <select
            id="audit-action-filter"
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-ink"
          >
            <option value="all">Semua Aksi Sensitif ({logs.length})</option>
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
          Memuat catatan audit dari Firestore...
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
            Belum ada catatan log sensitif
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Setiap aksi Void, ubah harga, opname stok, penyesuaian ongkir, atau
            perubahan pengaturan akan otomatis tercatat di sini.
          </p>
        </div>
      )}

      {!loading && !error && logs.length > 0 && filteredLogs.length === 0 && (
        <div className="mt-4 rounded-[16px] bg-canvas p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            Tidak ada catatan log yang cocok dengan filter
          </p>
          <button
            type="button"
            onClick={() => {
              setActionFilter("all");
              setSearchQuery("");
            }}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            Reset Filter Log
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

              <p className="mt-1 font-mono text-xs text-ink-muted">
                Target: {log.targetCollection}/{log.targetId} · Aktor:{" "}
                {log.actorId}
              </p>

              {(log.beforeData || log.afterData) && (
                <dl className="mt-3 grid gap-2 rounded-[12px] border border-border bg-surface p-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-ink-muted">Sebelum</dt>
                    <dd className="mt-0.5 break-words font-mono text-[11px] text-ink">
                      {formatAuditSnapshotSummary(log.beforeData)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-primary">Sesudah</dt>
                    <dd className="mt-0.5 break-words font-mono text-[11px] text-ink">
                      {formatAuditSnapshotSummary(log.afterData)}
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
