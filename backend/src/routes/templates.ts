import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest, labOf, logAudit, requireAuth, requireRoles, requireWrite } from "../middleware/auth";

const router = Router();

const templateSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  normStd: z.string().default(""),
  methodStd: z.string().default(""),
  resultSymbol: z.string().min(1).default("X"),
  resultUnit: z.string().default(""),
  formula: z.string().min(1),
  variables: z.array(z.string().min(1)).min(1),
  defaultMeta: z.record(z.any()).default({}),
  defaultEquipment: z.array(z.any()).default([]),
  defaultRows: z.array(z.record(z.any())).default([]),
  defaultCorrelations: z.array(z.object({ v1: z.string(), v2: z.string() })).default([]),
  normMin: z.string().default(""),
  normMax: z.string().default(""),
});

function serializeTemplate(t: any) {
  return {
    id: t.id,
    key: t.key,
    name: t.name,
    description: t.description,
    normStd: t.normStd,
    methodStd: t.methodStd,
    resultSymbol: t.resultSymbol,
    resultUnit: t.resultUnit,
    formula: t.formula,
    variables: JSON.parse(t.variablesJson || "[]"),
    defaultMeta: JSON.parse(t.defaultMetaJson || "{}"),
    defaultEquipment: JSON.parse(t.defaultEquipmentJson || "[]"),
    defaultRows: JSON.parse(t.defaultRowsJson || "[]"),
    defaultCorrelations: JSON.parse(t.defaultCorrelationsJson || "[]"),
    normMin: t.normMin,
    normMax: t.normMax,
    isSystem: t.isSystem,
    verificationStatus: t.verificationStatus,
    lastVerifiedAt: t.lastVerifiedAt,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

const OWN_ONLY = "Tizim shablonini o‘zgartirib bo‘lmaydi yoki shablon topilmadi";

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await prisma.formulaTemplate.findMany({
      where: { OR: [{ laboratoryId: labOf(req) }, { laboratoryId: null }] },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    });
    res.json({ ok: true, data: items.map(serializeTemplate) });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.post("/", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const p = templateSchema.parse(req.body);
    const created = await prisma.formulaTemplate.create({
      data: {
        laboratoryId: labOf(req),
        key: p.key.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "_"),
        name: p.name.trim(),
        description: p.description,
        normStd: p.normStd,
        methodStd: p.methodStd,
        resultSymbol: p.resultSymbol,
        resultUnit: p.resultUnit,
        formula: p.formula,
        variablesJson: JSON.stringify(p.variables),
        defaultMetaJson: JSON.stringify(p.defaultMeta),
        defaultEquipmentJson: JSON.stringify(p.defaultEquipment),
        defaultRowsJson: JSON.stringify(p.defaultRows),
        defaultCorrelationsJson: JSON.stringify(p.defaultCorrelations),
        normMin: p.normMin,
        normMax: p.normMax,
        isSystem: false,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "FormulaTemplate",
      entityId: created.id,
      details: { key: created.key, name: created.name },
    });
    res.status(201).json({ ok: true, data: serializeTemplate(created) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Shablon yaratishda xato" });
  }
});

router.put("/:id", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const p = templateSchema.partial().parse(req.body);
    const own = await prisma.formulaTemplate.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!own) return res.status(404).json({ ok: false, error: OWN_ONLY });
    const updated = await prisma.formulaTemplate.update({
      where: { id },
      data: {
        name: p.name,
        description: p.description,
        normStd: p.normStd,
        methodStd: p.methodStd,
        resultSymbol: p.resultSymbol,
        resultUnit: p.resultUnit,
        formula: p.formula,
        variablesJson: p.variables ? JSON.stringify(p.variables) : undefined,
        defaultMetaJson: p.defaultMeta ? JSON.stringify(p.defaultMeta) : undefined,
        defaultEquipmentJson: p.defaultEquipment ? JSON.stringify(p.defaultEquipment) : undefined,
        defaultRowsJson: p.defaultRows ? JSON.stringify(p.defaultRows) : undefined,
        defaultCorrelationsJson: p.defaultCorrelations ? JSON.stringify(p.defaultCorrelations) : undefined,
        normMin: p.normMin,
        normMax: p.normMax,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "FormulaTemplate",
      entityId: updated.id,
    });
    res.json({ ok: true, data: serializeTemplate(updated) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Shablon yangilashda xato" });
  }
});

router.delete("/:id", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const own = await prisma.formulaTemplate.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!own) return res.status(404).json({ ok: false, error: OWN_ONLY });
    await prisma.formulaTemplate.delete({ where: { id } });
    await logAudit({
      userId: req.user?.sub,
      action: "DELETE",
      entityType: "FormulaTemplate",
      entityId: id,
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Shablon o‘chirishda xato" });
  }
});

export default router;
