import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

/** Error with a message that is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message);
  }
}

export const notFound = (what = "Yozuv") => new ApiError(404, `${what} topilmadi`);
export const forbidden = () => new ApiError(403, "Ushbu amal uchun ruxsat yetarli emas");
export const conflict = (message: string, code?: string) => new ApiError(409, message, code);
export const invalid = (message: string) => new ApiError(400, message);

/** Lets an async route throw; the error ends in `errorHandler`. */
export const route =
  <R extends Request>(fn: (req: R, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req as R, res).catch(next);
  };

function zodMessage(err: ZodError): string {
  const issue = err.issues[0];
  const field = issue.path.join(".");
  const generic = /^(Required|Invalid|Expected|String must|Number must|Array must)/.test(issue.message);
  return generic ? `“${field || "ma’lumot"}” maydoni noto‘g‘ri yoki to‘ldirilmagan` : issue.message;
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  const send = (status: number, error: string, code?: string) =>
    res.status(status).json({ ok: false, error, ...(code ? { code } : {}) });
  if (err instanceof ApiError) return send(err.status, err.message, err.code);
  if (err instanceof ZodError) return send(400, zodMessage(err));
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return send(409, "Bunday yozuv allaqachon mavjud (nom, kod yoki raqam takrorlangan)");
    if (err.code === "P2003") return send(409, "Bu yozuv boshqa hujjatlarda ishlatilgan, shuning uchun o‘chirib bo‘lmaydi");
    if (err.code === "P2025") return send(404, "Yozuv topilmadi");
  }
  if (err?.code === "LIMIT_FILE_SIZE") return send(413, "Fayl hajmi 10 MB dan oshmasin");
  if (err?.type === "entity.parse.failed") return send(400, "So‘rov ma’lumoti noto‘g‘ri");
  if (err?.type === "entity.too.large") return send(413, "So‘rov hajmi juda katta");
  console.error("Unhandled error:", err);
  return send(500, "Serverda xato yuz berdi. Qayta urinib ko‘ring.");
}
