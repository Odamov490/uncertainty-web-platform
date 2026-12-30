import { Router } from "express";
import { z } from "zod";
import {
  calcControlChart,
  evaluateEquipmentVerification,
  evaluateMethodVerification,
} from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { nextNumber } from "../lib/numbering";
import { AuthRequest, labOf, logAudit, requireAuth, requireRoles } from "../middleware/auth";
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

const equipmentPoint = z.object({
  nominal: z.string(),
  readings: z.string(),
  referenceU: z.string().default(""),
  referenceK: z.string().default("2"),
  resolution: z.string().default(""),
  mpe: z.string(),
  mpeMode: z.enum(["abs", "pct"]).default("abs"),
});

const equipmentVerificationSchema = z.object({
  type: z.enum(["MULTIPOINT", "COMPARISON"]).default("MULTIPOINT"),
  date: z.string().optional(),
  criteria: z
    .object({ rule: z.enum(["SIMPLE", "GUARD_BAND", "ILAC_G8"]).default("GUARD_BAND") })
    .default({}),
  data: z.object({
    points: z.array(equipmentPoint).optional(),
    comp: z
      .object({
        xLab: z.string(),
        xRef: z.string(),
        uLab: z.string().default(""),
        uRef: z.string().default(""),
        sigmaPt: z.string().default(""),
      })
      .optional(),
  }),
  conclusionNote: z.string().default(""),
});

const text = z.string().optional();
const methodVerificationSchema = z.object({
  methodTemplateId: z.string().nullable().optional(),
  methodStandard: z.string().default(""),
  analyte: z.string().default(""),
  matrix: z.string().default(""),
  date: z.string().optional(),
  blocks: z.object({
    repText: text,
    groupsText: text,
    trueText: text,
    muRef: text,
    uRef: text,
    calText: text,
    blankText: text,
  }),
  criteria: z
    .object({
      sigmaR: text,
      maxRsdPct: text,
      maxRsdIpPct: text,
      recMin: text,
      recMax: text,
      minR2: text,
      maxLoq: text,
      maxUPct: text,
    })
    .default({}),
  conclusionNote: z.string().default(""),
});

async function assertOwnTemplate(req: AuthRequest, id: string | null | undefined) {
  if (!id) return;
  const found = await prisma.formulaTemplate.findFirst({
    where: { id, OR: [{ laboratoryId: labOf(req) }, { laboratoryId: null }] },
  });
  if (!found) throw new Error("Usul shabloni topilmadi");
}

/** Workflow guard: returns an error message when the transition is not allowed. */
function transitionError(action: string, status: string): string | null {
  if (action === "submit" && status !== "DRAFT") return "Faqat qoralama tekshiruvga yuboriladi";
  if ((action === "approve" || action === "reject") && status !== "REVIEW") {
    return "Hujjat tekshiruvda emas";
  }
  return null;
}

// =========================================================================
// EQUIPMENT VERIFICATIONS
// =========================================================================
router.get("/verifications/equipment", requireAuth, async (req: AuthRequest, res) => {
  try {
    const equipmentId = typeof req.query.equipmentId === "string" ? req.query.equipmentId : undefined;
    const items = await prisma.equipmentVerification.findMany({
      where: { laboratoryId: labOf(req), equipmentId },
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

router.get("/verifications/equipment/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const item = await prisma.equipmentVerification.findFirst({
    where: { id, laboratoryId: labOf(req) },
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
    const p = equipmentVerificationSchema.extend({ equipmentId: z.string().min(1) }).parse(req.body);
    const equipment = await prisma.equipmentCatalog.findFirst({
      where: { id: p.equipmentId, laboratoryId: labOf(req) },
    });
    if (!equipment) return res.status(404).json({ ok: false, error: "Uskuna topilmadi" });
    const { result, conclusion } = evaluateEquipmentVerification(p.type, p.criteria, p.data);
    const number = await nextNumber(labOf(req), "equipmentVerification");
    const created = await prisma.equipmentVerification.create({
      data: {
        laboratoryId: labOf(req),
        number,
        equipmentId: p.equipmentId,
        type: p.type,
        date: p.date || new Date().toISOString().slice(0, 10),
        performedById: req.user?.sub,
        criteriaJson: JSON.stringify(p.criteria),
        dataJson: JSON.stringify(p.data),
        resultJson: JSON.stringify(result),
        conclusion,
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
  const existing = await prisma.equipmentVerification.findFirst({ where: { id, laboratoryId: labOf(req) } });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });
  if (existing.status !== "DRAFT") {
    return res.status(409).json({ ok: false, error: "Faqat qoralama holatidagi hujjat tahrirlanadi" });
  }
  try {
    const p = equipmentVerificationSchema.parse(req.body);
    const { result, conclusion } = evaluateEquipmentVerification(p.type, p.criteria, p.data);
    const updated = await prisma.equipmentVerification.update({
      where: { id },
      data: {
        date: p.date,
        type: p.type,
        criteriaJson: JSON.stringify(p.criteria),
        dataJson: JSON.stringify(p.data),
        resultJson: JSON.stringify(result),
        conclusion,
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
  const existing = await prisma.equipmentVerification.findFirst({
    where: { id, laboratoryId: labOf(req) },
    include: { equipment: true },
  });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });
  const blocked = transitionError(action, existing.status);
  if (blocked) return res.status(409).json({ ok: false, error: blocked });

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
    const copy = await prisma.equipmentVerification.create({
      data: {
        laboratoryId: labOf(req),
        number: await nextNumber(labOf(req), "equipmentVerification"),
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
router.get("/verifications/method", requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await prisma.methodVerification.findMany({
      where: { laboratoryId: labOf(req) },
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

router.get("/verifications/method/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const item = await prisma.methodVerification.findFirst({
    where: { id, laboratoryId: labOf(req) },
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
    const p = methodVerificationSchema.parse(req.body);
    await assertOwnTemplate(req, p.methodTemplateId);
    const result = evaluateMethodVerification(p.blocks, p.criteria);
    const conclusion = result.conclusion;
    const created = await prisma.methodVerification.create({
      data: {
        laboratoryId: labOf(req),
        number: await nextNumber(labOf(req), "methodVerification"),
        methodTemplateId: p.methodTemplateId || null,
        methodStandard: p.methodStandard,
        analyte: p.analyte,
        matrix: p.matrix,
        date: p.date || new Date().toISOString().slice(0, 10),
        performedById: req.user?.sub,
        blocksJson: JSON.stringify(p.blocks),
        criteriaJson: JSON.stringify(p.criteria),
        resultJson: JSON.stringify(result),
        conclusion,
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
  const existing = await prisma.methodVerification.findFirst({ where: { id, laboratoryId: labOf(req) } });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });
  if (existing.status !== "DRAFT") {
    return res.status(409).json({ ok: false, error: "Faqat qoralama holatidagi hujjat tahrirlanadi" });
  }
  try {
    const p = methodVerificationSchema.parse(req.body);
    await assertOwnTemplate(req, p.methodTemplateId);
    const result = evaluateMethodVerification(p.blocks, p.criteria);
    const updated = await prisma.methodVerification.update({
      where: { id },
      data: {
        methodTemplateId: p.methodTemplateId || null,
        methodStandard: p.methodStandard,
        analyte: p.analyte,
        matrix: p.matrix,
        date: p.date,
        blocksJson: JSON.stringify(p.blocks),
        criteriaJson: JSON.stringify(p.criteria),
        resultJson: JSON.stringify(result),
        conclusion: result.conclusion,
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
  const existing = await prisma.methodVerification.findFirst({ where: { id, laboratoryId: labOf(req) } });
  if (!existing) return res.status(404).json({ ok: false, error: "Topilmadi" });
  const blocked = transitionError(action, existing.status);
  if (blocked) return res.status(409).json({ ok: false, error: blocked });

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
        await tx.formulaTemplate.updateMany({
          where: { id: existing.methodTemplateId, laboratoryId: existing.laboratoryId },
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
    const copy = await prisma.methodVerification.create({
      data: {
        laboratoryId: labOf(req),
        number: await nextNumber(labOf(req), "methodVerification"),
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
router.get("/control-series", requireAuth, async (req: AuthRequest, res) => {
  const series = await prisma.controlSeries.findMany({
    where: { equipment: { laboratoryId: labOf(req) } },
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
    const equipment = await prisma.equipmentCatalog.findFirst({
      where: { id: p.equipmentId, laboratoryId: labOf(req) },
    });
    if (!equipment) return res.status(404).json({ ok: false, error: "Uskuna topilmadi" });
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
    const series = await prisma.controlSeries.findFirst({
      where: { id, equipment: { laboratoryId: labOf(req) } },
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

router.delete("/control-series/:id", requireAuth, requireRoles("ADMIN", "METROLOGIST"), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const { count } = await prisma.controlSeries.deleteMany({
    where: { id, equipment: { laboratoryId: labOf(req) } },
  });
  if (!count) return res.status(404).json({ ok: false, error: "Seriya topilmadi" });
  await logAudit({ userId: req.user?.sub, action: "DELETE", entityType: "ControlSeries", entityId: id });
  res.json({ ok: true });
});

export default router;
