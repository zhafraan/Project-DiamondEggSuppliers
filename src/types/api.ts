import { z } from "zod";
import { isValidIndonesianPhone } from "@/lib/domain/phone";
import { MIN_KG_PURCHASE } from "@/lib/domain/stock";

export const unitTypeSchema = z.enum(["kg", "crate"]);

export const userRoleSchema = z.enum(["owner", "admin", "karyawan", "customer"]);

export const kgQuantitySchema = z
  .number()
  .finite("Jumlah kg tidak valid.")
  .min(MIN_KG_PURCHASE, `Minimal pembelian adalah ${MIN_KG_PURCHASE} kg.`);

export const crateQuantitySchema = z
  .number()
  .int("Jumlah peti harus bilangan bulat.")
  .min(1, "Minimal pembelian adalah 1 peti.");

export const indonesianPhoneSchema = z
  .string()
  .trim()
  .refine((val) => isValidIndonesianPhone(val), {
    message: "Format nomor HP Indonesia tidak valid (contoh: 081234567890).",
  });

export const completeCustomerProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(80, "Nama lengkap maksimal 80 karakter."),
  phone: indonesianPhoneSchema,
});

export const staffLoginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
});

export const restockInputSchema = z
  .object({
    unitType: unitTypeSchema,
    quantity: z.number().finite("Jumlah stok masuk tidak valid.").positive("Jumlah stok masuk harus lebih dari 0."),
    costPerKg: z
      .number()
      .finite("Harga modal per kg tidak valid.")
      .min(0, "Harga modal tidak boleh negatif."),
    note: z.string().trim().max(200, "Catatan maksimal 200 karakter.").optional(),
  })
  .superRefine((val, ctx) => {
    if (val.unitType === "crate" && !Number.isInteger(val.quantity)) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Jumlah peti stok masuk harus bilangan bulat.",
      });
    }
  });

export const damagedStockInputSchema = z.object({
  damagedKg: z
    .number()
    .finite("Berat telur pecah tidak valid.")
    .positive("Berat telur pecah atau susut harus lebih dari 0 kg."),
  note: z
    .string()
    .trim()
    .min(3, "Tuliskan catatan singkat penyebab telur pecah atau susut.")
    .max(200, "Catatan maksimal 200 karakter."),
});

export const stockAdjustmentInputSchema = z.object({
  targetStockKg: z
    .number()
    .finite("Target stok opname tidak valid.")
    .min(0, "Target stok tidak boleh kurang dari 0 kg."),
  reason: z
    .string()
    .trim()
    .min(5, "Alasan penyesuaian stok wajib diisi (minimal 5 karakter).")
    .max(200, "Alasan maksimal 200 karakter."),
});

export const updateProductPricingSchema = z.object({
  pricePerKg: z
    .number()
    .finite("Harga per kg tidak valid.")
    .min(0, "Harga per kg tidak boleh negatif."),
  pricePerCrate: z
    .number()
    .finite("Harga per peti tidak valid.")
    .min(0, "Harga per peti tidak boleh negatif."),
  minStockThresholdKg: z
    .number()
    .finite("Batas stok menipis tidak valid.")
    .min(0, "Batas stok menipis tidak boleh negatif."),
  isAvailable: z.boolean(),
  reason: z
    .string()
    .trim()
    .min(3, "Tuliskan alasan perubahan harga atau pengaturan stok.")
    .max(200, "Alasan maksimal 200 karakter."),
});

export const posPaymentMethodSchema = z.enum([
  "cash",
  "transfer",
  "qris_store",
]);

export const onlinePaymentMethodSchema = z.enum([
  "cod",
  "transfer",
  "qris_store",
]);

export const onlineDeliveryMethodSchema = z.enum(["pickup", "delivery"]);

export const posCheckoutSchema = z
  .object({
    unitType: unitTypeSchema,
    quantity: z.number().finite("Jumlah pembelian tidak valid."),
    paymentMethod: posPaymentMethodSchema,
    cashReceived: z
      .number()
      .finite("Nominal uang diterima tidak valid.")
      .min(0, "Nominal uang diterima tidak boleh negatif.")
      .optional(),
    customerName: z
      .string()
      .trim()
      .max(80, "Nama pelanggan maksimal 80 karakter.")
      .optional(),
    customerPhone: z.string().trim().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.unitType === "kg") {
      if (val.quantity < MIN_KG_PURCHASE) {
        ctx.addIssue({
          code: "custom",
          path: ["quantity"],
          message: `Minimal pembelian eceran adalah ${MIN_KG_PURCHASE} kg.`,
        });
      }
    } else if (!Number.isInteger(val.quantity) || val.quantity < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Minimal pembelian grosir adalah 1 peti (bilangan bulat).",
      });
    }

    if (
      val.customerPhone &&
      val.customerPhone.length > 0 &&
      !isValidIndonesianPhone(val.customerPhone)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["customerPhone"],
        message: "Format nomor HP pelanggan tidak valid (contoh: 081234567890).",
      });
    }
  });

export const onlineOrderSchema = z
  .object({
    unitType: unitTypeSchema,
    quantity: z.number().finite("Jumlah pesanan tidak valid."),
    deliveryMethod: onlineDeliveryMethodSchema,
    paymentMethod: onlinePaymentMethodSchema,
    customerName: z
      .string()
      .trim()
      .min(2, "Nama pemesan minimal 2 karakter.")
      .max(80, "Nama pemesan maksimal 80 karakter."),
    customerPhone: indonesianPhoneSchema,
    address: z.string().trim().max(250, "Alamat maksimal 250 karakter.").optional(),
    landmark: z.string().trim().max(120, "Patokan maksimal 120 karakter.").optional(),
    notes: z.string().trim().max(200, "Catatan maksimal 200 karakter.").optional(),
    recipientPhone: z.string().trim().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.unitType === "kg") {
      if (val.quantity < MIN_KG_PURCHASE) {
        ctx.addIssue({
          code: "custom",
          path: ["quantity"],
          message: `Minimal pembelian eceran adalah ${MIN_KG_PURCHASE} kg.`,
        });
      }
    } else if (!Number.isInteger(val.quantity) || val.quantity < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Minimal pembelian grosir adalah 1 peti (bilangan bulat).",
      });
    }

    if (val.deliveryMethod === "delivery") {
      if (!val.address || val.address.trim().length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["address"],
          message: "Alamat lengkap pengantaran wajib diisi (minimal 5 karakter).",
        });
      }
      const targetPhone = val.recipientPhone?.trim() || val.customerPhone;
      if (!isValidIndonesianPhone(targetPhone)) {
        ctx.addIssue({
          code: "custom",
          path: ["recipientPhone"],
          message: "Format nomor HP penerima tidak valid.",
        });
      }
    }
  });

export const adjustDeliveryFeeSchema = z.object({
  deliveryFee: z
    .number()
    .finite("Ongkos kirim tidak valid.")
    .min(0, "Ongkos kirim tidak boleh negatif."),
  reason: z
    .string()
    .trim()
    .min(3, "Alasan perubahan ongkos kirim wajib diisi (minimal 3 karakter).")
    .max(200, "Alasan maksimal 200 karakter."),
});

export const voidOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Alasan pembatalan wajib diisi (minimal 5 karakter).")
    .max(250, "Alasan maksimal 250 karakter."),
});

export function isSafeQrisImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) {
    return true;
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return !/\s/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalIndonesianPhoneSchema = z
  .string()
  .trim()
  .refine((val) => val.length === 0 || isValidIndonesianPhone(val), {
    message:
      "Format nomor WhatsApp toko tidak valid (contoh: 081234567890 atau 6281234567890).",
  });

const qrisImageUrlSchema = z
  .string()
  .trim()
  .max(500, "Tautan gambar QRIS maksimal 500 karakter.")
  .refine((val) => isSafeQrisImageUrl(val), {
    message:
      "Tautan gambar QRIS harus diawali https:// atau jalur lokal seperti /images/qris-toko.png.",
  });

const operationalSettingsFields = {
  defaultDeliveryFee: z
    .number()
    .finite("Ongkos kirim standar tidak valid.")
    .min(0, "Ongkos kirim standar tidak boleh negatif."),
  freeDeliveryMinKg: z
    .number()
    .finite("Batas gratis ongkos kirim tidak valid.")
    .min(0, "Batas gratis ongkos kirim tidak boleh negatif."),
  bankName: z
    .string()
    .trim()
    .max(60, "Nama bank maksimal 60 karakter."),
  bankAccountNumber: z
    .string()
    .trim()
    .max(40, "Nomor rekening maksimal 40 karakter.")
    .refine((val) => val.length === 0 || /^[0-9\s-]+$/.test(val), {
      message: "Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung.",
    }),
  bankAccountHolder: z
    .string()
    .trim()
    .max(80, "Nama pemilik rekening maksimal 80 karakter."),
  qrisImageUrl: qrisImageUrlSchema,
  reason: z
    .string()
    .trim()
    .min(3, "Alasan perubahan pengaturan wajib diisi (minimal 3 karakter).")
    .max(200, "Alasan maksimal 200 karakter."),
};

export const updateStoreSettingsAdminSchema = z.object({
  ...operationalSettingsFields,
});

export const updateStoreSettingsOwnerSchema = z.object({
  storeName: z
    .string()
    .trim()
    .min(2, "Nama toko minimal 2 karakter.")
    .max(100, "Nama toko maksimal 100 karakter."),
  storeAddress: z
    .string()
    .trim()
    .max(250, "Alamat toko maksimal 250 karakter."),
  storeWhatsapp: optionalIndonesianPhoneSchema,
  allowManualDeliveryFee: z.boolean(),
  ...operationalSettingsFields,
});
