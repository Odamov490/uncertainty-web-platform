import { z } from "zod";

/** "2026-12-30" (or ISO) → Date; "" and null clear the value; undefined leaves it unchanged. */
export const dateField = z
  .string()
  .regex(/^(\d{4}-\d{2}-\d{2}.*)?$/, "Sana YYYY-OO-KK ko‘rinishida bo‘lsin")
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v ? new Date(v.slice(0, 10)) : null))
  .refine((d) => !d || Number.isFinite(d.getTime()), "Bunday sana mavjud emas");

export const requiredDate = z
  .string({ required_error: "Sanani kiriting" })
  .regex(/^\d{4}-\d{2}-\d{2}/, "Sanani kiriting")
  .transform((v) => new Date(v.slice(0, 10)))
  .refine((d) => Number.isFinite(d.getTime()), "Bunday sana mavjud emas");

export const text = z.string().trim().max(4000).default("");
export const name = (message: string) => z.string({ required_error: message }).trim().min(1, message).max(500);
/** Empty select values arrive as "". */
export const refId = z
  .string()
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null));
export const num = z.number().finite().nullable().optional();

export function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
