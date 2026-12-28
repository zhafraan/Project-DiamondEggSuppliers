"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FileText,
  Lock,
  LogIn,
  PackageOpen,
  ShoppingBag,
} from "lucide-react";
import { BottomNav } from "@/components/layout/BottomNav";
import { TransferInstructionCard } from "@/components/orders/TransferInstructionCard";
import { useAuth } from "@/components/providers/AuthProvider";
import { HeaderAuthActions } from "@/components/storefront/HeaderAuthActions";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  getDeliveryMethodLabel,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from "@/lib/domain/orders";
import { formatRupiah } from "@/lib/domain/pricing";
import { canPlaceOnlineOrder } from "@/lib/domain/roles";
import { formatKgNumber } from "@/lib/domain/stock";
import { subscribeCustomerOrders } from "@/lib/firebase/order-service";
import { subscribeStoreSettings } from "@/lib/firebase/settings-service";
import type { Order, StoreSettings } from "@/types/domain";

function getStatusPillClass(order: Order): string {
  if (order.orderStatus === "cancelled" || order.paymentStatus === "voided") {
    return "bg-red-100 text-danger";
  }
  if (order.orderStatus === "completed") {
    return "bg-surface-subtle text-primary";
  }
  if (order.orderStatus === "out_for_delivery" || order.orderStatus === "ready") {
    return "bg-accent text-deep-dark";
  }
  return "bg-warning-wash text-warning";
}

export default function CustomerHistoryPage() {
  const {
    firebaseUser,
    profile,
    loading: authLoading,
    isConfigured,
    isDemoMode,
  } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null,
  );
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canUseBackend = isConfigured || isDemoMode;
  const isAuthenticated = Boolean(profile && (firebaseUser || isDemoMode));
  const customerUid = profile?.id ?? firebaseUser?.uid ?? "";
  const canAccessHistory = Boolean(
    isAuthenticated &&
      profile &&
      profile.isActive &&
      canPlaceOnlineOrder(profile.role),
  );

  useEffect(() => {
    if (!canUseBackend || !customerUid || !canAccessHistory) {
      return;
    }

    const unsubOrders = subscribeCustomerOrders(
      customerUid,
      50,
      (nextOrders) => {
        setOrders(nextOrders);
        setError(null);
        setLoadingOrders(false);
      },
      (err) => {
        setError(err.message);
        setLoadingOrders(false);
      },
    );

    const unsubSettings = subscribeStoreSettings(
      (nextSettings) => setStoreSettings(nextSettings),
      () => {
        // Opsional
      },
    );

    return () => {
      unsubOrders();
      unsubSettings();
    };
  }, [canUseBackend, customerUid, canAccessHistory]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas pb-24 text-ink md:pb-12">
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
                Riwayat Pesanan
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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
              Riwayat Pesanan
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Pantau status pesanan Anda dan unduh nota digital kapan saja.
            </p>
          </div>
          <Link
            href="/pesan"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Pesan Lagi</span>
          </Link>
        </div>

        {!canUseBackend && (
          <div className="mt-6 max-w-lg rounded-[20px] border border-border bg-surface p-6 text-sm text-ink-muted">
            <p>
              Silakan masuk melalui halaman Masuk untuk melihat riwayat pesanan
              Anda.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Masuk
            </Link>
          </div>
        )}

        {canUseBackend && authLoading && (
          <div
            role="status"
            className="mt-6 rounded-[20px] border border-border bg-surface p-8 text-center text-sm text-ink-muted"
          >
            Memuat akun Anda...
          </div>
        )}

        {canUseBackend && !authLoading && (!isAuthenticated || !profile) && (
          <div className="mt-6 max-w-lg rounded-[24px] border border-border bg-surface p-6 sm:p-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-surface-subtle text-primary">
              <LogIn className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Masuk untuk Melihat Riwayat Pesanan
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Masuk dengan akun Anda untuk melihat daftar pesanan dan mengunduh
              nota digital.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Masuk
            </Link>
          </div>
        )}

        {canUseBackend && !authLoading && isAuthenticated && profile && !profile.isActive && (
          <div className="mt-6 max-w-lg rounded-[24px] border border-danger/30 bg-surface p-6 sm:p-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-red-50 text-danger">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Akun Nonaktif
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Akun Anda sedang tidak aktif. Silakan hubungi pengelola toko untuk
              bantuan.
            </p>
          </div>
        )}

        {canUseBackend &&
          !authLoading &&
          isAuthenticated &&
          profile &&
          profile.isActive &&
          !canPlaceOnlineOrder(profile.role) && (
            <div className="mt-6 max-w-lg rounded-[24px] border border-border bg-surface p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-ink">
                Gunakan Menu Antrean Pesanan
              </h2>
              <p className="mt-2 text-sm text-ink-muted">
                Akun Karyawan memantau seluruh pesanan dan nota melalui halaman
                Antrean Pesanan di dashboard.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/pesanan"
                  className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  Buka Antrean Pesanan
                </Link>
                <Link
                  href="/dashboard/kasir"
                  className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-subtle"
                >
                  Kasir Kios
                </Link>
              </div>
            </div>
          )}

        {canUseBackend && !authLoading && isAuthenticated && canAccessHistory && (
          <div className="mt-6 space-y-4">
            {loadingOrders && (
              <div
                role="status"
                className="rounded-[20px] border border-border bg-surface p-8 text-center text-sm text-ink-muted"
              >
                Memuat riwayat pesanan...
              </div>
            )}

            {!loadingOrders && error && (
              <div
                role="alert"
                className="rounded-[20px] border border-danger/30 bg-red-50 p-5 text-sm text-danger"
              >
                {error}
              </div>
            )}

            {!loadingOrders && !error && orders.length === 0 && (
              <div className="rounded-[24px] border border-border bg-surface p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-canvas text-ink-muted">
                  <PackageOpen className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-display text-xl font-bold text-ink">
                  Belum Ada Pesanan
                </h2>
                <p className="mt-1.5 text-sm text-ink-muted">
                  Pesanan yang Anda buat akan tampil di sini beserta tautan nota
                  digitalnya.
                </p>
                <Link
                  href="/pesan"
                  className="mt-5 inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  Buat Pesanan
                </Link>
              </div>
            )}

            {!loadingOrders &&
              !error &&
              orders.map((order) => {
                const showTransferInfo =
                  order.paymentStatus === "pending" &&
                  order.orderStatus !== "cancelled" &&
                  (order.paymentMethod === "transfer" ||
                    order.paymentMethod === "qris_store");

                return (
                  <article
                    key={order.id}
                    className="rounded-[20px] border border-border bg-surface p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                      <div>
                        <p className="font-mono text-xs font-semibold text-primary">
                          {order.orderNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {formatIndonesianDateTime(order.createdAt)} WIB ·{" "}
                          {getDeliveryMethodLabel(order.deliveryMethod)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusPillClass(order)}`}
                        >
                          {getOrderStatusLabel(order.orderStatus)}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            order.paymentStatus === "paid"
                              ? "bg-surface-subtle text-primary"
                              : order.paymentStatus === "voided"
                                ? "bg-red-100 text-danger"
                                : "bg-canvas text-ink-muted"
                          }`}
                        >
                          {getPaymentMethodLabel(order.paymentMethod)}:{" "}
                          {getPaymentStatusLabel(order.paymentStatus)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1 text-sm">
                        {order.items.map((item, idx) => (
                          <p key={`${order.id}-${idx}`} className="font-medium text-ink">
                            {item.name} ({item.unitType === "crate" ? `${item.qty} peti` : `${formatKgNumber(item.qty)} kg`} / {formatKgNumber(item.weightKg)} kg)
                          </p>
                        ))}
                        {order.deliveryAddress && (
                          <p className="text-xs text-ink-muted">
                            Tujuan: {order.deliveryAddress.address}
                            {order.deliveryAddress.landmark
                              ? ` (${order.deliveryAddress.landmark})`
                              : ""}
                          </p>
                        )}
                        {order.voidReason && (
                          <p className="text-xs font-medium text-danger">
                            Alasan pembatalan: {order.voidReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <p className="text-xs text-ink-muted">
                            Total {order.deliveryFee > 0 ? `(termasuk ongkos kirim ${formatRupiah(order.deliveryFee)})` : ""}
                          </p>
                          <p className="font-display text-xl font-bold text-primary tabular-nums">
                            {formatRupiah(order.totalAmount)}
                          </p>
                        </div>

                        {order.receiptId && (
                          <Link
                            href={`/nota/${order.receiptId}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-canvas px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                          >
                            <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                            <span>Lihat Nota</span>
                          </Link>
                        )}
                      </div>
                    </div>

                    {showTransferInfo && (
                      <div className="mt-4">
                        <TransferInstructionCard
                          order={order}
                          storeSettings={storeSettings}
                        />
                      </div>
                    )}
                  </article>
                );
              })}
          </div>
        )}
      </main>

      <BottomNav variant="public" />
    </div>
  );
}
