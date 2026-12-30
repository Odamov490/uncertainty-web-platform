import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Response } from "express";
import multer from "multer";
import { invalid, notFound } from "../lib/http";

const ROOT = path.resolve(process.env.UPLOAD_DIR || "uploads");

/** The type is decided by the content, not by the name the browser sent. */
const TYPES = [
  { ext: "pdf", mime: "application/pdf", magic: Buffer.from("%PDF-") },
  { ext: "png", mime: "image/png", magic: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { ext: "jpg", mime: "image/jpeg", magic: Buffer.from([0xff, 0xd8, 0xff]) },
];

export const uploadFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 5 },
}).single("file");

/** Browsers send UTF-8 names that multer reads as latin1. */
function cleanName(original: string, ext: string): string {
  const base = path.basename(Buffer.from(original, "latin1").toString("utf8")).replace(/\.[^.]*$/, "");
  const safe = base.replace(/[^\p{L}\p{N} ._()-]+/gu, "_").replace(/^\.+/, "").trim().slice(0, 100);
  return `${safe || "fayl"}.${ext}`;
}

export async function storeFile(laboratoryId: string, file?: Express.Multer.File) {
  if (!file?.size) throw invalid("Faylni tanlang");
  const type = TYPES.find((t) => file.buffer.subarray(0, t.magic.length).equals(t.magic));
  if (!type) throw invalid("Faqat PDF, PNG yoki JPG fayl yuklanadi");
  const relative = `${laboratoryId}/${randomUUID()}.${type.ext}`;
  await mkdir(path.join(ROOT, laboratoryId), { recursive: true });
  await writeFile(path.join(ROOT, relative), file.buffer);
  return { attachmentPath: relative, attachmentName: cleanName(file.originalname, type.ext) };
}

export async function removeFile(relative: string | null) {
  if (relative) await rm(path.join(ROOT, relative), { force: true });
}

export async function sendFile(res: Response, relative: string | null, name: string | null) {
  const full = relative ? path.resolve(ROOT, relative) : "";
  if (!full.startsWith(ROOT + path.sep)) throw notFound("Fayl");
  const info = await stat(full).catch(() => null);
  if (!info) throw notFound("Fayl");
  const type = TYPES.find((t) => full.endsWith(`.${t.ext}`))!;
  res.setHeader("Content-Type", type.mime);
  res.setHeader("Content-Length", info.size);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(name || path.basename(full))}`);
  createReadStream(full).pipe(res);
}
