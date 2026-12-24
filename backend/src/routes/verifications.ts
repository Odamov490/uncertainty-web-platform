import { Router } from "express";
import { z } from "zod";
import { calcControlChart } from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { AuthRequest, logAudit, requireAuth, requireRoles } from "../middleware/auth";
import { canReview, canWrite, makeVerifyToken } from "../utils/auth";

const router = Router();

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function nextNumber(prefix: "VR-EQ" | "VR-ME", count: number) {
  const year = new Date().getFullYear();
  const rand = Math.floor(10 + Math.random() * 89);
  return `${prefix}-${year}-${String(count + 1).padStart(4, "0")}-${rand}`;
}

// =========================================================================
// EQUIPMENT VERIFICATIONS
// =========================================================================
router.get("/verifications/equipment", requireAuth, async (req, res) => {
  try {
    const equipmentId = typeof req.query.equipmentId === "string" ? req.query.equipmentId : undefined;
    const items = await prisma.equipmentVerification.findMany({
      where: equipmentId ? { equipmentId } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        equipment: { select: { id: true, code: true, name: true, serialNumber: true, unit: true, status: true } },
        performedBy: { select: { id: true, fullName: true, role: true } },
      },
    });
    res.json({
      ok: true,
      data: items.map((x) => ({
        ...x,
        criteria: safeJson(x.criteriaJson, {}),
        data: safeJson(x.dataJson, {}),
        result: safeJson(x.resultJson, null),
      })),
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.get("/verifications/equipment/:id", requireAuth, async (req, res) => {
  const id = String(req.params.id);
  const item = await prisma.equipmentVerification.findUnique({
    where: { id },
    include: {
      equipment: true,
      performedBy: { select: { id: true, fullName: true, category: true, role: true } },
    },
  });
  if (!item) return res.status(404).json({ ok: false, error: "Verifikatsiya topilmadi" });
  res.json({
    ok: true,
    data: {
      ...item,
      criteria: safeJson(item.criteriaJson, {}),
      data: safeJson(item.dataJson, {}),
      result: safeJson(item.resultJson, null),
    },
  });
});

router.post("/verifications/equipment", requireAuth, async (req: AuthRequest, res) => {
  if (!canWrite(req.user?.role)) {
    return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
  }
  try {
    const p = z
      .object({
        equipmentId: z.string().min(1),
        type: z.enum(["MULTIPOINT", "CONTROL_CHECK", "COMPARISON"]).default("MULTIPOINT"),
        date: z.string().optional(),
        criteria: z.any().default({}),
        data: z.any().default({}),
        result: z.any().optional().nullable(),
        conclusion: z.enum(["YAROQLI", "YAROQSIZ", "SHARTLI"]).default("YAROQLI"),
        conclusionNote: z.string().default(""),
      })
      .parse(req.body);

    const count = await prisma.equipmentVerification.count();
    const number = await nextNumber("VR-EQ", count);
    const created = await prisma.equipmentVerification.create({
      data: {
        number,
        equipmentId: p.equipmentId,
        type: p.type,
        date: p.date || new Date().toISOString().slice(0, 10),
        performedById: req.user?.sub,
        criteriaJson: JSON.stringify(p.criteria),
        dataJson: JSON.stringify(p.data),
        resultJson: p.result ? JSON.stringify(p.result) : null,
        conclusion: p.conclusion,
        conclusionNote: p.conclusionNote,
        status: "DRAFT",
        verifyToken: makeVerifyToken(),
      },
      include: { equipment: true },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "EquipmentVerification",
      entityId: created.id,
      details: { number: created.number, conclusion: created.conclusion },
    });
    res.status(201).json({
      ok: true,
      data: {
        ...created,
        criteria: safeJson(created.criteriaJson, {}),
        data: safeJson(created.dataJson, {}),
        result: safeJson(created.resultJson, null),
      },
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yaratishda xato" });
  }
});

router.put("/verifications/equipment/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!canWrite(req.user?.role)) {
    return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
  }
  const id = String(req.params.id);
  const existing = await prisma.equipmentVerification.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });
  if (existing.status === "APPROVED" && req.user?.role !== "ADMIN") {
    return res.status(403).json({ ok: false, error: "Tasdiqlangan hujjatni tahrirlab bo‘lmaydi" });
  }
  try {
    const p = z
      .object({
        date: z.string().optional(),
        type: z.enum(["MULTIPOINT", "CONTROL_CHECK", "COMPARISON"]).optional(),
        criteria: z.any().optional(),
        data: z.any().optional(),
        result: z.any().optional().nullable(),
        conclusion: z.enum(["YAROQLI", "YAROQSIZ", "SHARTLI"]).optional(),
        conclusionNote: z.string().optional(),
      })
      .parse(req.body);
    const updated = await prisma.equipmentVerification.update({
      where: { id },
      data: {
        date: p.date,
        type: p.type,
        criteriaJson: p.criteria !== undefined ? JSON.stringify(p.criteria) : undefined,
        dataJson: p.data !== undefined ? JSON.stringify(p.data) : undefined,
        resultJson: p.result !== undefined ? JSON.stringify(p.result) : undefined,
        conclusion: p.conclusion,
        conclusionNote: p.conclusionNote,
      },
      include: { equipment: true },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "EquipmentVerification",
      entityId: id,
    });
    res.json({
      ok: true,
      data: {
        ...updated,
        criteria: safeJson(updated.criteriaJson, {}),
        data: safeJson(updated.dataJson, {}),
        result: safeJson(updated.resultJson, null),
      },
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yangilashda xato" });
  }
});

router.post("/verifications/equipment/:id/:action", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const action = String(req.params.action);
  const existing = await prisma.equipmentVerification.findUnique({
    where: { id },
    include: { equipment: true },
  });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });

  if (action === "submit") {
    if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
    const updated = await prisma.equipmentVerification.update({
      where: { id },
      data: { status: "REVIEW" },
    });
    await logAudit({ userId: req.user?.sub, action: "SUBMIT", entityType: "EquipmentVerification", entityId: id });
    return res.json({ ok: true, data: updated });
  }

  if (action === "approve") {
    if (!canReview(req.user?.role)) {
      return res.status(403).json({ ok: false, error: "Tasdiqlash faqat METROLOGIST yoki ADMIN uchun" });
    }
    const now = new Date();
    const intervalDays = existing.equipment.verificationIntervalDays || 365;
    const nextDue = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
    const newEqStatus = existing.conclusion === "YAROQSIZ" ? "BLOCKED" : "ACTIVE";

    const updated = await prisma.$transaction(async (tx) => {
      await tx.equipmentCatalog.update({
        where: { id: existing.equipmentId },
        data: {
          lastVerifiedAt: now,
          nextVerificationDue: nextDue,
          status: newEqStatus,
        },
      });
      return tx.equipmentVerification.update({
        where: { id },
        data: {
          status: "APPROVED",
          reviewedById: req.user?.sub,
          approvedById: req.user?.sub,
          approvedAt: now,
        },
      });
    });
    await logAudit({
      userId: req.user?.sub,
      action: "APPROVE",
      entityType: "EquipmentVerification",
      entityId: id,
      details: { equipmentStatus: newEqStatus },
    });
    return res.json({ ok: true, data: updated });
  }

  if (action === "reject") {
    if (!canReview(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
    const updated = await prisma.equipmentVerification.update({
      where: { id },
      data: { status: "DRAFT" },
    });
    await logAudit({ userId: req.user?.sub, action: "REJECT", entityType: "EquipmentVerification", entityId: id });
    return res.json({ ok: true, data: updated });
  }

  if (action === "duplicate") {
    if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
    const count = await prisma.equipmentVerification.count();
    const copy = await prisma.equipmentVerification.create({
      data: {
        number: await nextNumber("VR-EQ", count),
        equipmentId: existing.equipmentId,
        type: existing.type,
        date: new Date().toISOString().slice(0, 10),
        performedById: req.user?.sub,
        criteriaJson: existing.criteriaJson,
        dataJson: existing.dataJson,
        resultJson: existing.resultJson,
        conclusion: existing.conclusion,
        conclusionNote: existing.conclusionNote,
        status: "DRAFT",
        verifyToken: makeVerifyToken(),
      },
    });
    return res.status(201).json({ ok: true, data: copy });
  }

  res.status(400).json({ ok: false, error: "Noma'lum amal" });
});

// =========================================================================
// METHOD VERIFICATIONS
// =========================================================================
router.get("/verifications/method", requireAuth, async (_req, res) => {
  try {
    const items = await prisma.methodVerification.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        methodTemplate: { select: { id: true, key: true, name: true, formula: true } },
        performedBy: { select: { id: true, fullName: true, role: true } },
      },
    });
    res.json({
      ok: true,
      data: items.map((x) => ({
        ...x,
        blocks: safeJson(x.blocksJson, {}),
        criteria: safeJson(x.criteriaJson, {}),
        result: safeJson(x.resultJson, null),
      })),
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.get("/verifications/method/:id", requireAuth, async (req, res) => {
  const id = String(req.params.id);
  const item = await prisma.methodVerification.findUnique({
    where: { id },
    include: {
      methodTemplate: true,
      performedBy: { select: { id: true, fullName: true, category: true, role: true } },
    },
  });
  if (!item) return res.status(404).json({ ok: false, error: "Topilmadi" });
  res.json({
    ok: true,
    data: {
      ...item,
      blocks: safeJson(item.blocksJson, {}),
      criteria: safeJson(item.criteriaJson, {}),
      result: safeJson(item.resultJson, null),
    },
  });
});

router.post("/verifications/method", requireAuth, async (req: AuthRequest, res) => {
  if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
  try {
    const p = z
      .object({
        methodTemplateId: z.string().nullable().optional(),
        methodStandard: z.string().default(""),
        analyte: z.string().default(""),
        matrix: z.string().default(""),
        date: z.string().optional(),
        blocks: z.any().default({}),
        criteria: z.any().default({}),
        result: z.any().optional().nullable(),
        conclusion: z.enum(["MUVOFIQ", "MUVOFIQ_EMAS", "SHARTLI"]).default("MUVOFIQ"),
        conclusionNote: z.string().default(""),
      })
      .parse(req.body);
    const count = await prisma.methodVerification.count();
    const created = await prisma.methodVerification.create({
      data: {
        number: await nextNumber("VR-ME", count),
        methodTemplateId: p.methodTemplateId || null,
        methodStandard: p.methodStandard,
        analyte: p.analyte,
        matrix: p.matrix,
        date: p.date || new Date().toISOString().slice(0, 10),
        performedById: req.user?.sub,
        blocksJson: JSON.stringify(p.blocks),
        criteriaJson: JSON.stringify(p.criteria),
        resultJson: p.result ? JSON.stringify(p.result) : null,
        conclusion: p.conclusion,
        conclusionNote: p.conclusionNote,
        status: "DRAFT",
        verifyToken: makeVerifyToken(),
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "MethodVerification",
      entityId: created.id,
      details: { number: created.number },
    });
    res.status(201).json({
      ok: true,
      data: {
        ...created,
        blocks: safeJson(created.blocksJson, {}),
        criteria: safeJson(created.criteriaJson, {}),
        result: safeJson(created.resultJson, null),
      },
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yaratishda xato" });
  }
});

router.put("/verifications/method/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
  const id = String(req.params.id);
  const existing = await prisma.methodVerification.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });
  if (existing.status === "APPROVED" && req.user?.role !== "ADMIN") {
    return res.status(403).json({ ok: false, error: "Tasdiqlangan hujjatni tahrirlab bo‘lmaydi" });
  }
  try {
    const p = z
      .object({
        methodTemplateId: z.string().nullable().optional(),
        methodStandard: z.string().optional(),
        analyte: z.string().optional(),
        matrix: z.string().optional(),
        date: z.string().optional(),
        blocks: z.any().optional(),
        criteria: z.any().optional(),
        result: z.any().optional().nullable(),
        conclusion: z.enum(["MUVOFIQ", "MUVOFIQ_EMAS", "SHARTLI"]).optional(),
        conclusionNote: z.string().optional(),
      })
      .parse(req.body);
    const updated = await prisma.methodVerification.update({
      where: { id },
      data: {
        methodTemplateId: p.methodTemplateId === undefined ? undefined : p.methodTemplateId || null,
        methodStandard: p.methodStandard,
        analyte: p.analyte,
        matrix: p.matrix,
        date: p.date,
        blocksJson: p.blocks !== undefined ? JSON.stringify(p.blocks) : undefined,
        criteriaJson: p.criteria !== undefined ? JSON.stringify(p.criteria) : undefined,
        resultJson: p.result !== undefined ? JSON.stringify(p.result) : undefined,
        conclusion: p.conclusion,
        conclusionNote: p.conclusionNote,
      },
    });
    await logAudit({ userId: req.user?.sub, action: "UPDATE", entityType: "MethodVerification", entityId: id });
    res.json({
      ok: true,
      data: {
        ...updated,
        blocks: safeJson(updated.blocksJson, {}),
        criteria: safeJson(updated.criteriaJson, {}),
        result: safeJson(updated.resultJson, null),
      },
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yangilashda xato" });
  }
});

router.post("/verifications/method/:id/:action", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const action = String(req.params.action);
  const existing = await prisma.methodVerification.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });

  if (action === "submit") {
    if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
    const updated = await prisma.methodVerification.update({ where: { id }, data: { status: "REVIEW" } });
    await logAudit({ userId: req.user?.sub, action: "SUBMIT", entityType: "MethodVerification", entityId: id });
    return res.json({ ok: true, data: updated });
  }

  if (action === "approve") {
    if (!canReview(req.user?.role)) {
      return res.status(403).json({ ok: false, error: "Tasdiqlash faqat METROLOGIST yoki ADMIN uchun" });
    }
    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      if (existing.methodTemplateId && existing.conclusion === "MUVOFIQ") {
        await tx.formulaTemplate.update({
          where: { id: existing.methodTemplateId },
          data: { verificationStatus: "VERIFIED", lastVerifiedAt: now },
        });
      }
      return tx.methodVerification.update({
        where: { id },
        data: {
          status: "APPROVED",
          reviewedById: req.user?.sub,
          approvedById: req.user?.sub,
          approvedAt: now,
        },
      });
    });
    await logAudit({
      userId: req.user?.sub,
      action: "APPROVE",
      entityType: "MethodVerification",
      entityId: id,
    });
    return res.json({ ok: true, data: updated });
  }

  if (action === "reject") {
    if (!canReview(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
    const updated = await prisma.methodVerification.update({ where: { id }, data: { status: "DRAFT" } });
    await logAudit({ userId: req.user?.sub, action: "REJECT", entityType: "MethodVerification", entityId: id });
    return res.json({ ok: true, data: updated });
  }

  if (action === "duplicate") {
    if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
    const count = await prisma.methodVerification.count();
    const copy = await prisma.methodVerification.create({
      data: {
        number: await nextNumber("VR-ME", count),
        methodTemplateId: existing.methodTemplateId,
        methodStandard: existing.methodStandard,
        analyte: existing.analyte,
        matrix: existing.matrix,
        date: new Date().toISOString().slice(0, 10),
        performedById: req.user?.sub,
        blocksJson: existing.blocksJson,
        criteriaJson: existing.criteriaJson,
        resultJson: existing.resultJson,
        conclusion: existing.conclusion,
        conclusionNote: existing.conclusionNote,
        status: "DRAFT",
        verifyToken: makeVerifyToken(),
      },
    });
    return res.status(201).json({ ok: true, data: copy });
  }

  res.status(400).json({ ok: false, error: "Noma'lum amal" });
});

// =========================================================================
// CONTROL SERIES & POINTS (Shewhart Control Charts)
// =========================================================================
router.get("/control-series", requireAuth, async (_req, res) => {
  const series = await prisma.controlSeries.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      equipment: { select: { id: true, name: true, code: true, unit: true } },
      points: { orderBy: { createdAt: "asc" } },
    },
  });
  res.json({ ok: true, data: series });
});

router.post("/control-series", requireAuth, async (req: AuthRequest, res) => {
  if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
  try {
    const p = z
      .object({
        equipmentId: z.string().min(1),
        name: z.string().min(1),
        unit: z.string().default(""),
        centerValue: z.number().nullable().optional(),
        sdValue: z.number().nullable().optional(),
        baselineCount: z.number().int().min(2).default(10),
      })
      .parse(req.body);
    const created = await prisma.controlSeries.create({
      data: {
        equipmentId: p.equipmentId,
        name: p.name,
        unit: p.unit,
        centerValue: p.centerValue ?? null,
        sdValue: p.sdValue ?? null,
        baselineCount: p.baselineCount,
      },
      include: { equipment: true, points: true },
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yaratishda xato" });
  }
});

router.post("/control-series/:id/points", requireAuth, async (req: AuthRequest, res) => {
  if (!canWrite(req.user?.role)) return res.status(403).json({ ok: false, error: "Ruxsat yo‘q" });
  try {
    const id = String(req.params.id);
    const series = await prisma.controlSeries.findUnique({
      where: { id },
      include: { points: { orderBy: { createdAt: "asc" } } },
    });
    if (!series) return res.status(404).json({ ok: false, error: "Seriya topilmadi" });
    const p = z
      .object({
        date: z.string().optional(),
        value: z.number(),
        note: z.string().default(""),
      })
      .parse(req.body);

    const allVals = [...series.points.map((pt) => pt.value), p.value];
    let violation = "";
    if (allVals.length >= 2) {
      const chart = calcControlChart(allVals, {
        center: series.centerValue ?? undefined,
        sd: series.sdValue ?? undefined,
        baselineCount: series.baselineCount,
      });
      const lastViols = chart.violations.filter((v) => v.index === allVals.length - 1);
      if (lastViols.length) violation = lastViols.map((v) => v.rule).join(", ");
    }

    const pt = await prisma.controlPoint.create({
      data: {
        seriesId: id,
        date: p.date || new Date().toISOString().slice(0, 10),
        value: p.value,
        note: p.note,
        violation,
        createdById: req.user?.sub,
      },
    });
    res.status(201).json({ ok: true, data: pt });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Nuqta qo‘shishda xato" });
  }
});

router.delete("/control-series/:id", requireAuth, requireRoles("ADMIN", "METROLOGIST"), async (req, res) => {
  await prisma.controlSeries.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

export default router;
