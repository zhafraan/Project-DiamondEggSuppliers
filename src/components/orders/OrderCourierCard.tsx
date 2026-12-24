"use client";

import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  FileText,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Truck,
} from "lucide-react";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  buildGoogleMapsSearchUrl,
  canAdjustDeliveryFee,
  canVoidOrder,
  getDeliveryMethodLabel,
  getOrderChannelLabel,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from "@/lib/domain/orders";
import { buildWhatsappUrl, isValidIndonesianPhone } from "@/lib/domain/phone";
import { formatRupiah } from "@/lib/domain/pricing";
import { formatKgNumber } from "@/lib/domain/stock";
import type { Order, OrderStatus, UserRole } from "@/types/domain";

interface OrderCourierCardProps {
  order: Order;
  actorRole: UserRole;
  allowManualDeliveryFee: boolean;
  busyOrderId: string | null;
  onUpdateProgress: (
    orderId: string,
    nextOrderStatus?: OrderStatus,
    markAsPaid?: boolean,
  ) => Promise<void>;
  onOpenAdjustFee: (order: Order) => void;
  onOpenVoid: (order: Order) => void;
}

function getOrderStatusBadgeClass(order: Order): string {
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

export function OrderCourierCard({
  order,
  actorRole,
  allowManualDeliveryFee,
  busyOrderId,
  onUpdateProgress,
  onOpenAdjustFee,
  onOpenVoid,
}: OrderCourierCardProps) {
  const isBusy = busyOrderId === order.id;
  const isActive =
    order.orderStatus !== "completed" &&
    order.orderStatus !== "cancelled" &&
    order.paymentStatus !== "voided";

  const isDelivery = order.deliveryMethod === "delivery";
  const isCodPending =
    isActive && order.paymentMethod === "cod" && order.paymentStatus === "pending";
  const isTransferOrQrisPending =
    isActive &&
    (order.paymentMethod === "transfer" ||
      order.paymentMethod === "qris_store") &&
    order.paymentStatus === "pending";

  const contactPhone =
    order.deliveryAddress?.recipientPhone || order.customerPhone || "";
  const hasValidContact = Boolean(
    contactPhone && isValidIndonesianPhone(contactPhone),
  );
  const waCustomerUrl = hasValidContact
    ? buildWhatsappUrl(
        contactPhone,
        `Halo ${order.customerName}, ini dari Diamond Egg Suppliers terkait pesanan ${order.orderNumber}.`,
      )
    : null;
  const telHref = hasValidContact ? `tel:+${contactPhone}` : null;
  const mapsUrl = order.deliveryAddress?.address
    ? buildGoogleMapsSearchUrl(
        order.deliveryAddress.address,
        order.deliveryAddress.landmark,
      )
    : null;

  const showAdjustFee = canAdjustDeliveryFee(
    actorRole,
    order,
    allowManualDeliveryFee,
  );
  const showVoid = canVoidOrder(actorRole, order);

  return (
    <article className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
      {/* Header: Nomor, Kanal & Status */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-primary">
              {order.orderNumber}
            </span>
            <span className="rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
              {getOrderChannelLabel(order.channel)}
            </span>
            <span className="rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
              {getDeliveryMethodLabel(order.deliveryMethod)}
            </span>
          </div>
          <h2 className="mt-1.5 font-display text-lg font-bold text-ink">
            {order.customerName}
          </h2>
          <p className="text-xs text-ink-muted">
            {formatIndonesianDateTime(order.createdAt)} WIB
            {contactPhone ? ` · +${contactPhone}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${getOrderStatusBadgeClass(order)}`}
          >
            {getOrderStatusLabel(order.orderStatus)}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              order.paymentStatus === "paid"
                ? "bg-surface-subtle text-primary"
                : order.paymentStatus === "voided"
                  ? "bg-red-100 text-danger"
                  : "bg-warning-wash text-warning"
            }`}
          >
            {getPaymentMethodLabel(order.paymentMethod)}:{" "}
            {getPaymentStatusLabel(order.paymentStatus)}
          </span>
        </div>
      </div>

      {/* Isi Pesanan & Nominal */}
      <div className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="space-y-2 md:col-span-7">
          {order.items.map((item, idx) => (
            <div
              key={`${order.id}-item-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-canvas px-3.5 py-2.5 text-sm"
            >
              <span className="font-semibold text-ink">
                {item.name} (
                {item.unitType === "crate"
                  ? `${item.qty} peti`
                  : `${formatKgNumber(item.qty)} kg`}
                )
              </span>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {formatKgNumber(item.weightKg)} kg ·{" "}
                {formatRupiah(item.subtotal)}
              </span>
            </div>
          ))}

          {isDelivery && order.deliveryAddress && (
            <div className="rounded-[14px] border border-border bg-surface-subtle/35 p-3.5 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-primary">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Alamat Pengantaran Kurir</span>
              </p>
              <p className="mt-1 text-sm font-medium text-ink">
                {order.deliveryAddress.address}
              </p>
              {order.deliveryAddress.landmark && (
                <p className="mt-1 text-ink-muted">
                  Patokan: {order.deliveryAddress.landmark}
                </p>
              )}
              {order.deliveryAddress.notes && (
                <p className="mt-1 text-ink-muted">
                  Catatan: {order.deliveryAddress.notes}
                </p>
              )}
            </div>
          )}

          {order.voidReason && (
            <p className="rounded-[10px] border border-danger/25 bg-red-50 px-3 py-2 text-xs font-medium text-danger">
              Alasan Void: {order.voidReason}
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-[14px] bg-canvas p-4 md:col-span-5">
          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Subtotal</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {formatRupiah(order.subtotalAmount)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Ongkos Kirim</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {formatRupiah(order.deliveryFee)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-2">
              <dt className="text-sm font-semibold text-ink">Total Tagihan</dt>
              <dd className="font-display text-2xl font-bold text-primary tabular-nums">
                {formatRupiah(order.totalAmount)}
              </dd>
            </div>
          </dl>

          {/* Aksi Kurir Mobile-First: Maps, WA, Telepon */}
          {(mapsUrl || waCustomerUrl || telHref) && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[8px] border border-primary/30 bg-surface px-3 text-sm font-semibold text-primary transition-colors hover:bg-surface-subtle"
                >
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Buka Google Maps</span>
                </a>
              )}
              {waCustomerUrl && (
                <a
                  href={waCustomerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-[8px] bg-accent px-3 text-xs font-semibold text-deep-dark transition-colors hover:bg-accent/90"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              )}
              {telHref && (
                <a
                  href={telHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Telepon</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bar Aksi Pemenuhan, Terima COD, Ongkir, Nota & Void */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
        {/* Tombol Besar Kurir: Selesai & Terima COD */}
        {isCodPending && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onUpdateProgress(order.id, "completed", true)}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50 sm:flex-none"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {isBusy
                ? "Menyimpan..."
                : `Selesai & Terima COD (${formatRupiah(order.totalAmount)})`}
            </span>
          </button>
        )}

        {/* Konfirmasi Lunas Transfer / QRIS */}
        {isTransferOrQrisPending && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onUpdateProgress(order.id, undefined, true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{isBusy ? "Memproses..." : "Tandai Lunas (Bukti Valid)"}</span>
          </button>
        )}

        {/* Transisi Status Operasional */}
        {isActive && order.orderStatus === "confirmed" && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onUpdateProgress(order.id, "processing", false)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-subtle disabled:opacity-50"
          >
            Mulai Proses
          </button>
        )}

        {isActive &&
          isDelivery &&
          (order.orderStatus === "confirmed" ||
            order.orderStatus === "processing" ||
            order.orderStatus === "ready") && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() =>
                void onUpdateProgress(order.id, "out_for_delivery", false)
              }
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-primary/30 bg-surface-subtle px-4 text-xs font-semibold text-primary hover:bg-surface-subtle/80 disabled:opacity-50"
            >
              <Truck className="h-4 w-4" aria-hidden="true" />
              <span>Berangkat Antar</span>
            </button>
          )}

        {isActive &&
          order.deliveryMethod === "pickup" &&
          (order.orderStatus === "confirmed" ||
            order.orderStatus === "processing") && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onUpdateProgress(order.id, "ready", false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-primary/30 bg-surface-subtle px-4 text-xs font-semibold text-primary hover:bg-surface-subtle/80 disabled:opacity-50"
            >
              Siap Diambil
            </button>
          )}

        {isActive && order.paymentStatus === "paid" && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onUpdateProgress(order.id, "completed", true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Tandai Selesai</span>
          </button>
        )}

        {showAdjustFee && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onOpenAdjustFee(order)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle disabled:opacity-50"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ubah Ongkir</span>
          </button>
        )}

        {order.receiptId && (
          <Link
            href={`/nota/${order.receiptId}`}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Nota &amp; PDF</span>
          </Link>
        )}

        {showVoid && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onOpenVoid(order)}
            className="ml-auto inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-danger/35 bg-surface px-3.5 text-xs font-semibold text-danger hover:bg-red-50 disabled:opacity-50"
          >
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Void / Batalkan</span>
          </button>
        )}
      </div>
    </article>
  );
}
