import { jsPDF } from "jspdf";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  getOrderChannelLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from "@/lib/domain/orders";
import { formatRupiah } from "@/lib/domain/pricing";
import { formatKgNumber } from "@/lib/domain/stock";
import type { Receipt, StoreSettings } from "@/types/domain";

export function buildReceiptPdf(
  receipt: Receipt,
  storeSettings?: StoreSettings | null,
): jsPDF {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const storeName = storeSettings?.storeName || "Diamond Egg Suppliers";
  const storeAddress = storeSettings?.storeAddress || "";
  const storeWhatsapp = storeSettings?.storeWhatsapp || "";

  const left = 18;
  const right = 192;
  let y = 20;

  // Brand header bar (Primary Green #015B34)
  pdf.setFillColor(1, 91, 52);
  pdf.rect(0, 0, 210, 38, "F");

  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(17);
  pdf.text(storeName, left, 14, { maxWidth: 118 });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(229, 240, 234);
  const subtitleParts = [
    storeAddress,
    storeWhatsapp ? `WhatsApp: +${storeWhatsapp}` : "",
  ].filter(Boolean);
  const subtitleText =
    subtitleParts.length > 0
      ? subtitleParts.join(" | ")
      : "Nota Resmi Penjualan Telur Ayam Negeri";
  const subtitleLines = pdf.splitTextToSize(subtitleText, 118) as string[];
  pdf.text(subtitleLines.slice(0, 2), left, 21);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(217, 155, 38);
  pdf.text("NOTA DIGITAL", right, 14, { align: "right" });

  pdf.setFont("courier", "bold");
  pdf.setFontSize(10);
  pdf.setTextColor(255, 255, 255);
  pdf.text(receipt.receiptNumber, right, 21, { align: "right" });

  y = 48;

  // Metadata two-column block
  pdf.setTextColor(17, 31, 24);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.text("Informasi Pelanggan", left, y);
  pdf.text("Detail Transaksi", 112, y);

  y += 6;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(75, 94, 84);

  const leftStartY = y;
  const customerLines = pdf.splitTextToSize(
    `Nama: ${receipt.customerName || "Pelanggan Kios"}`,
    88,
  ) as string[];
  pdf.text(customerLines, left, y);
  let leftY = y + Math.max(1, customerLines.length) * 4.8 + 0.7;

  pdf.text(
    `Nomor HP: ${receipt.customerPhone ? `+${receipt.customerPhone}` : "-"}`,
    left,
    leftY,
    { maxWidth: 88 },
  );
  leftY += 5.5;
  pdf.text(`Diterbitkan oleh: ${receipt.issuedBy || "Petugas"}`, left, leftY, {
    maxWidth: 88,
  });

  let rightY = leftStartY;
  pdf.text(
    `Tanggal: ${formatIndonesianDateTime(receipt.createdAt)} WIB`,
    112,
    rightY,
    { maxWidth: 80 },
  );
  rightY += 5.5;
  pdf.text(`Kanal: ${getOrderChannelLabel(receipt.channel)}`, 112, rightY, {
    maxWidth: 80,
  });
  rightY += 5.5;
  pdf.text(
    `Pembayaran: ${getPaymentMethodLabel(receipt.paymentMethod)} (${getPaymentStatusLabel(receipt.paymentStatus)})`,
    112,
    rightY,
    { maxWidth: 80 },
  );

  y = Math.max(leftY, rightY) + 10;

  // Table header
  pdf.setFillColor(229, 240, 234);
  pdf.rect(left, y, right - left, 9, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9.5);
  pdf.setTextColor(1, 91, 52);
  pdf.text("Produk", left + 3, y + 6);
  pdf.text("Jumlah", 92, y + 6);
  pdf.text("Berat", 118, y + 6, { align: "right" });
  pdf.text("Harga Satuan", 154, y + 6, { align: "right" });
  pdf.text("Subtotal", right - 3, y + 6, { align: "right" });

  y += 14;

  // Table rows
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(17, 31, 24);

  let subtotalSum = 0;
  for (const item of receipt.itemsSnapshot) {
    subtotalSum += item.subtotal;
    const qtyLabel =
      item.unitType === "crate"
        ? `${item.qty} peti`
        : `${formatKgNumber(item.qty)} kg`;
    const priceSuffix = item.unitType === "crate" ? "/peti" : "/kg";

    pdf.text(item.name, left + 3, y);
    pdf.text(qtyLabel, 92, y);
    pdf.text(`${formatKgNumber(item.weightKg)} kg`, 118, y, { align: "right" });
    pdf.text(`${formatRupiah(item.unitPrice)}${priceSuffix}`, 154, y, {
      align: "right",
    });
    pdf.text(formatRupiah(item.subtotal), right - 3, y, { align: "right" });

    y += 3;
    pdf.setDrawColor(213, 226, 218);
    pdf.line(left, y, right, y);
    y += 7;
  }

  // Totals block
  y += 2;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(75, 94, 84);
  pdf.text("Total Berat", 125, y);
  pdf.setTextColor(17, 31, 24);
  pdf.text(`${formatKgNumber(receipt.totalWeightKg)} kg`, right - 3, y, {
    align: "right",
  });

  y += 6;
  pdf.setTextColor(75, 94, 84);
  pdf.text("Subtotal Produk", 125, y);
  pdf.setTextColor(17, 31, 24);
  pdf.text(formatRupiah(subtotalSum), right - 3, y, { align: "right" });

  y += 6;
  pdf.setTextColor(75, 94, 84);
  pdf.text("Ongkos Kirim", 125, y);
  pdf.setTextColor(17, 31, 24);
  pdf.text(formatRupiah(receipt.deliveryFee), right - 3, y, { align: "right" });

  y += 4;
  pdf.setDrawColor(1, 91, 52);
  pdf.setLineWidth(0.5);
  pdf.line(125, y, right, y);

  y += 8;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.setTextColor(1, 91, 52);
  pdf.text("Total Pembayaran", 125, y);
  pdf.text(formatRupiah(receipt.totalAmount), right - 3, y, { align: "right" });

  if (receipt.paymentStatus === "voided") {
    y += 12;
    pdf.setFillColor(254, 226, 226);
    pdf.rect(left, y, right - left, 10, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setTextColor(185, 28, 28);
    pdf.text(
      "Status Nota: Dibatalkan (stok telah dikembalikan)",
      left + 4,
      y + 6.5,
    );
  }

  // Footer
  pdf.setDrawColor(213, 226, 218);
  pdf.setLineWidth(0.2);
  pdf.line(left, 272, right, 272);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(75, 94, 84);
  pdf.text(
    `Terima kasih telah berbelanja di ${storeName}. Standar grosir: 1 peti = 10 kg.`,
    left,
    278,
  );
  pdf.text(
    "Dokumen ini diterbitkan secara elektronik dan sah tanpa tanda tangan basah.",
    left,
    283,
  );

  return pdf;
}

export function downloadReceiptPdf(
  receipt: Receipt,
  storeSettings?: StoreSettings | null,
): void {
  const pdf = buildReceiptPdf(receipt, storeSettings);
  pdf.save(`${receipt.receiptNumber}.pdf`);
}
