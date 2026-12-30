import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { canReview } from "../utils/auth";
import { AuthRequest, labOf, logAudit, requireAuth, requireWrite } from "../middleware/auth";

const router = Router();

const uniqueError = (err: any) =>
  err?.code === "P2002" ? "Bu kodli uskuna laboratoriyangizda allaqachon mavjud" : null;

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/)
  .nullable()
  .optional()
  .or(z.literal(""))
  .transform((v) => (v === undefined ? undefined : v ? new Date(v.slice(0, 10)) : null));

/** Overdue calibration or verification is derived at read time, never stored. */
export function withEffectiveStatus<
  T extends { status: string; validUntil: Date | null; nextVerificationDue: Date | null },
>(eq: T): T {
  const now = Date.now();
  const overdue = [eq.validUntil, eq.nextVerificationDue].some((d) => d && d.getTime() + 86400000 <= now);
  return eq.status === "ACTIVE" && overdue ? { ...eq, status: "EXPIRED" } : eq;
}

const equipmentSchema = z.object({
  code: z.string().optional().nullable(),
  param: z.string().min(1),
  name: z.string().min(1),
  range: z.string().default(""),
  unit: z.string().default(""),
  error: z.string().default("0"),
  mode: z.enum(["abs", "pct"]).default("abs"),
  serialNumber: z.string().default(""),
  type: z.string().default(""),
  certificateNo: z.string().default(""),
  calibratedAt: dateField,
  validUntil: dateField,
  verificationIntervalDays: z.number().int().min(1).max(3650).default(365),
  status: z.enum(["ACTIVE", "BLOCKED", "RETIRED"]).default("ACTIVE"),
  notes: z.string().default(""),
  isActive: z.boolean().optional(),
});

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await prisma.equipmentCatalog.findMany({
      where: { laboratoryId: labOf(req) },
      orderBy: [{ param: "asc" }, { name: "asc" }],
    });
    res.json({ ok: true, data: items.map(withEffectiveStatus) });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.get("/:id", requireAuth, async (req: AuthRequest, res) => {
  const item = await prisma.equipmentCatalog.findFirst({
    where: { id: String(req.params.id), laboratoryId: labOf(req) },
    include: {
      verifications: {
        orderBy: { createdAt: "desc" },
        select: { id: true, number: true, type: true, date: true, conclusion: true, status: true },
      },
      controlSeries: { select: { id: true, name: true, _count: { select: { points: true } } } },
    },
  });
  if (!item) return res.status(404).json({ ok: false, error: "Uskuna topilmadi" });
  res.json({ ok: true, data: withEffectiveStatus(item) });
});

router.post("/", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const parsed = equipmentSchema.parse(req.body);
    const created = await prisma.equipmentCatalog.create({
      data: {
        laboratoryId: labOf(req),
        type: parsed.type,
        certificateNo: parsed.certificateNo,
        calibratedAt: parsed.calibratedAt,
        validUntil: parsed.validUntil,
        verificationIntervalDays: parsed.verificationIntervalDays,
        status: parsed.status,
        code: parsed.code?.trim() || null,
        param: parsed.param.trim(),
        name: parsed.name.trim(),
        range: parsed.range,
        unit: parsed.unit,
        error: parsed.error,
        mode: parsed.mode,
        serialNumber: parsed.serialNumber,
        notes: parsed.notes,
        isActive: parsed.isActive ?? true,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "EquipmentCatalog",
      entityId: created.id,
      details: { name: created.name, param: created.param },
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: uniqueError(err) || err?.message || "Uskuna yaratishda xato" });
  }
});

router.put("/:id", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const body = equipmentSchema.partial().parse(req.body);
    const parsed = Object.fromEntries(
      Object.entries(body).filter(([key]) => key in req.body)
    ) as typeof body;
    const existing = await prisma.equipmentCatalog.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!existing) return res.status(404).json({ ok: false, error: "Uskuna topilmadi" });
    if (
      existing.status === "BLOCKED" &&
      parsed.status === "ACTIVE" &&
      !canReview(req.user?.role)
    ) {
      return res.status(403).json({ ok: false, error: "Blokdan chiqarish faqat METROLOGIST yoki ADMIN uchun" });
    }
    const updated = await prisma.equipmentCatalog.update({
      where: { id },
      data: {
        ...parsed,
        code: parsed.code === undefined ? undefined : parsed.code?.trim() || null,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "EquipmentCatalog",
      entityId: updated.id,
      details: parsed,
    });
    res.json({ ok: true, data: updated });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: uniqueError(err) || err?.message || "Yangilashda xato" });
  }
});

router.delete("/:id", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.equipmentCatalog.findFirst({
      where: { id, laboratoryId: labOf(req) },
      include: { _count: { select: { verifications: true, controlSeries: true } } },
    });
    if (!existing) return res.status(404).json({ ok: false, error: "Uskuna topilmadi" });
    if (existing._count.verifications || existing._count.controlSeries) {
      return res.status(409).json({
        ok: false,
        error: "Uskunada verifikatsiya yozuvlari bor. O‘chirish o‘rniga holatini “Hisobdan chiqarilgan” qiling.",
      });
    }
    await prisma.equipmentCatalog.delete({ where: { id } });
    await logAudit({
      userId: req.user?.sub,
      action: "DELETE",
      entityType: "EquipmentCatalog",
      entityId: id,
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "O‘chirishda xato" });
  }
});

export default router;
