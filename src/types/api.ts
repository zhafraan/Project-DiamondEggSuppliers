import { z } from "zod";
import { isValidIndonesianPhone } from "@/lib/domain/phone";
import { MIN_KG_PURCHASE } from "@/lib/domain/stock";

export const unitTypeSchema = z.enum(["kg", "crate"]);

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
