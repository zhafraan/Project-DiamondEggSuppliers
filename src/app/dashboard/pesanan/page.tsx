"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  PackageOpen,
  Search,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import {
  AdjustDeliveryFeeModal,
  VoidOrderModal,
} from "@/components/orders/OrderActionModals";
import { OrderCourierCard } from "@/components/orders/OrderCourierCard";
import { useAuth } from "@/components/providers/AuthProvider";
import { STAFF_ROLES } from "@/lib/domain/roles";
import {
  adjustOrderDeliveryFee,
  subscribeOrders,
  updateOrderProgress,
  voidOrderTransaction,
} from "@/lib/firebase/order-service";
import { subscribeStoreSettings } from "@/lib/firebase/settings-service";
import type { Order, OrderStatus, StoreSettings } from "@/types/domain";

type QueueTab = "active" | "courier" | "completed" | "voided" | "all";
type ChannelFilter = "all" | "online" | "kios_pos";

function OrdersQueueContent() {
  const { profile } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<QueueTab>("active");
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const [feeModalOrder, setFeeModalOrder] = useState<Order | null>(null);
  const [feeModalBusy, setFeeModalBusy] = useState(false);
  const [feeModalError, setFeeModalError] = useState<string | null>(null);

  const [voidModalOrder, setVoidModalOrder] = useState<Order | null>(null);
  const [voidModalBusy, setVoidModalBusy] = useState(false);
  const [voidModalError, setVoidModalError] = useState<string | null>(null);

  useEffect(() => {
    const unsubOrders = subscribeOrders(
      120,
      (nextOrders) => {
        setOrders(nextOrders);
        setLoadError(null);
        setLoading(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoading(false);
      },
    );

    const unsubSettings = subscribeStoreSettings(
      (nextSettings) => setStoreSettings(nextSettings),
      () => {
        // Pengaturan opsional
      },
    );

    return () => {
      unsubOrders();
      unsubSettings();
    };
  }, []);

  const counts = useMemo(() => {
    let active = 0;
    let courier = 0;
    let completed = 0;
    let voided = 0;

    for (const order of orders) {
      if (order.orderStatus === "cancelled" || order.paymentStatus === "voided") {
        voided += 1;
      } else if (order.orderStatus === "completed") {
        completed += 1;
      } else {
        active += 1;
        if (order.deliveryMethod === "delivery") {
          courier += 1;
        }
      }
    }
    return { active, courier, completed, voided, all: orders.length };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (channelFilter !== "all" && order.channel !== channelFilter) {
        return false;
      }

      const isVoided =
        order.orderStatus === "cancelled" || order.paymentStatus === "voided";
      const isCompleted = order.orderStatus === "completed" && !isVoided;
      const isActive = !isVoided && !isCompleted;

      if (tab === "active" && !isActive) return false;
      if (tab === "courier" && !(isActive && order.deliveryMethod === "delivery")) {
        return false;
      }
      if (tab === "completed" && !isCompleted) return false;
      if (tab === "voided" && !isVoided) return false;

      if (q) {
        const haystack = [
          order.orderNumber,
          order.customerName,
          order.customerPhone,
          order.deliveryAddress?.address ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [orders, tab, channelFilter, searchQuery]);

  async function handleUpdateProgress(
    orderId: string,
    nextOrderStatus?: OrderStatus,
    markAsPaid?: boolean,
  ) {
    if (!profile) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setBusyOrderId(orderId);
    try {
      const updated = await updateOrderProgress({
        actor: {
          id: profile.id,
          name: profile.name || profile.email,
          role: profile.role,
        },
        orderId,
        nextOrderStatus,
        markAsPaid,
      });
      setFeedbackSuccess(
        `Pesanan ${updated.orderNumber} berhasil diperbarui.`,
      );
    } catch (error) {
      setFeedbackError(
        error instanceof Error
          ? error.message
          : "Gagal memperbarui status pesanan.",
      );
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleConfirmAdjustFee(
    orderId: string,
    nextFee: number,
    reason: string,
  ) {
    if (!profile) return;
    setFeeModalBusy(true);
    setFeeModalError(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const updated = await adjustOrderDeliveryFee({
        actor: { id: profile.id, role: profile.role },
        orderId,
        deliveryFee: nextFee,
        reason,
      });
      setFeeModalOrder(null);
      setFeedbackSuccess(
        `Ongkos kirim ${updated.orderNumber} diperbarui dan tercatat di audit log.`,
      );
    } catch (error) {
      setFeeModalError(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan penyesuaian ongkos kirim.",
      );
    } finally {
      setFeeModalBusy(false);
    }
  }

  async function handleConfirmVoid(orderId: string, reason: string) {
    if (!profile) return;
    setVoidModalBusy(true);
    setVoidModalError(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const updated = await voidOrderTransaction({
        actor: {
          id: profile.id,
          name: profile.name || profile.email,
          role: profile.role,
        },
        orderId,
        reason,
      });
      setVoidModalOrder(null);
      setFeedbackSuccess(
        `Transaksi ${updated.orderNumber} berhasil di-Void. Stok telah dikembalikan dan tercatat di audit log.`,
      );
    } catch (error) {
      setVoidModalError(
        error instanceof Error ? error.message : "Gagal melakukan Void transaksi.",
      );
    } finally {
      setVoidModalBusy(false);
    }
  }

  const tabs: { id: QueueTab; label: string; count: number }[] = [
    { id: "active", label: "Antrean Aktif", count: counts.active },
    { id: "courier", label: "Kurir Antar", count: counts.courier },
    { id: "completed", label: "Selesai", count: counts.completed },
    { id: "voided", label: "Void / Batal", count: counts.voided },
    { id: "all", label: "Semua", count: counts.all },
  ];

  const allowManualDeliveryFee = storeSettings?.allowManualDeliveryFee ?? false;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
            Antrean Pesanan &amp; Kartu Kurir
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Proses pesanan online, buka Google Maps, hubungi pembeli 1-tap, dan
            selesaikan COD langsung dari HP lapangan.
          </p>
        </div>
      </section>

      {/* Filter Tabs & Pencarian */}
      <section className="space-y-3 rounded-[20px] border border-border bg-surface p-4 sm:p-5">
        <div
          role="tablist"
          aria-label="Filter status pesanan"
          className="flex flex-wrap gap-2"
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-white"
                    : "bg-canvas text-ink hover:bg-surface-subtle"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-surface text-ink-muted"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-8">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <label htmlFor="orders-search" className="sr-only">
              Cari nomor pesanan, nama pelanggan, nomor HP, atau alamat
            </label>
            <input
              id="orders-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari nomor pesanan, nama, no. HP, atau alamat..."
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-3.5 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="orders-channel-filter" className="sr-only">
              Filter kanal penjualan
            </label>
            <select
              id="orders-channel-filter"
              value={channelFilter}
              onChange={(event) =>
                setChannelFilter(event.target.value as ChannelFilter)
              }
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm font-medium text-ink"
            >
              <option value="all">Semua Kanal (Online &amp; Kios)</option>
              <option value="online">Pesanan Online Saja</option>
              <option value="kios_pos">Transaksi Kasir Kios Saja</option>
            </select>
          </div>
        </div>
      </section>

      {feedbackError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[14px] border border-danger/30 bg-red-50 p-4 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{feedbackError}</p>
        </div>
      )}

      {feedbackSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[14px] border border-primary/25 bg-surface-subtle p-4 text-sm text-primary"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{feedbackSuccess}</p>
        </div>
      )}

      {loading && (
        <div
          role="status"
          className="rounded-[20px] border border-border bg-surface p-8 text-center text-sm text-ink-muted"
        >
          Memuat antrean pesanan real-time dari Firestore...
        </div>
      )}

      {!loading && loadError && (
        <div
          role="alert"
          className="rounded-[20px] border border-danger/30 bg-red-50 p-6 text-sm text-danger"
        >
          <p className="font-semibold">Gagal memuat antrean pesanan</p>
          <p className="mt-1">{loadError}</p>
        </div>
      )}

      {!loading && !loadError && filteredOrders.length === 0 && (
        <div className="rounded-[24px] border border-border bg-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-canvas text-ink-muted">
            <PackageOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-ink">
            Tidak Ada Pesanan pada Filter Ini
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Pesanan online baru dan transaksi kasir kios akan muncul otomatis di
            halaman ini secara real-time.
          </p>
        </div>
      )}

      {!loading && !loadError && profile && filteredOrders.length > 0 && (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <OrderCourierCard
              key={order.id}
              order={order}
              actorRole={profile.role}
              allowManualDeliveryFee={allowManualDeliveryFee}
              busyOrderId={busyOrderId}
              onUpdateProgress={handleUpdateProgress}
              onOpenAdjustFee={(target) => {
                setFeeModalError(null);
                setFeeModalOrder(target);
              }}
              onOpenVoid={(target) => {
                setVoidModalError(null);
                setVoidModalOrder(target);
              }}
            />
          ))}
        </div>
      )}

      <AdjustDeliveryFeeModal
        key={feeModalOrder?.id ?? "closed-fee"}
        order={feeModalOrder}
        busy={feeModalBusy}
        error={feeModalError}
        onClose={() => setFeeModalOrder(null)}
        onConfirm={handleConfirmAdjustFee}
      />

      <VoidOrderModal
        key={voidModalOrder?.id ?? "closed-void"}
        order={voidModalOrder}
        busy={voidModalBusy}
        error={voidModalError}
        onClose={() => setVoidModalOrder(null)}
        onConfirm={handleConfirmVoid}
      />
    </div>
  );
}

export default function OrdersQueuePage() {
  return (
    <DashboardShell allowedRoles={STAFF_ROLES}>
      <OrdersQueueContent />
    </DashboardShell>
  );
}
