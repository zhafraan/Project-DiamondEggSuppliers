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
  email: z.string().trim().email("Format email staff tidak valid."),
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
