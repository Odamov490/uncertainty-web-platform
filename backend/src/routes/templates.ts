import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { assertRefs } from "../lib/crud";
import { refId } from "../lib/fields";
import { errorHandler, forbidden, notFound } from "../lib/http";
import { canReview } from "../utils/auth";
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
  defaultCorrelations: z.array(z.object({ v1: z.string(), v2: z.string(), r: z.number().min(-1).max(1).nullable().optional(), auto: z.boolean().optional() })).default([]),
  normMin: z.string().default(""),
  normMax: z.string().default(""),
  normDocumentId: refId,
  methodDocumentId: refId,
  /** Quantity symbol → equipment id. */
  equipmentMap: z.record(z.string()).default({}),
});
const templateRefs = { normDocumentId: "normativeDocument", methodDocumentId: "normativeDocument" };

async function assertEquipment(req: AuthRequest, map?: Record<string, string>) {
  const ids = [...new Set(Object.values(map ?? {}).filter(Boolean))];
  if (ids.length && (await prisma.equipmentCatalog.count({ where: { id: { in: ids }, laboratoryId: labOf(req) } })) !== ids.length) {
    throw notFound("Uskuna");
  }
}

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
    normDocumentId: t.normDocumentId,
    methodDocumentId: t.methodDocumentId,
    equipmentMap: JSON.parse(t.equipmentMapJson || "{}"),
    ownerId: t.ownerId,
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
    // The laboratory's own copy replaces the shared template with the same key.
    const own = new Set(items.filter((t) => t.laboratoryId).map((t) => t.key));
    res.json({ ok: true, data: items.filter((t) => t.laboratoryId || !own.has(t.key)).map(serializeTemplate) });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.post("/", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const p = templateSchema.parse(req.body);
    await assertRefs(req, p, templateRefs);
    await assertEquipment(req, p.equipmentMap);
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
        normDocumentId: p.normDocumentId,
        methodDocumentId: p.methodDocumentId,
        equipmentMapJson: JSON.stringify(p.equipmentMap),
        ownerId: req.user?.sub,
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
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.put("/:id", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const body = templateSchema.partial().parse(req.body);
    const p = Object.fromEntries(Object.entries(body).filter(([k]) => k in req.body)) as typeof body;
    await assertRefs(req, p, templateRefs);
    await assertEquipment(req, p.equipmentMap);
    const own = await prisma.formulaTemplate.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!own) return res.status(404).json({ ok: false, error: OWN_ONLY });
    if (!canReview(req.user!.role) && own.ownerId !== req.user!.sub) throw forbidden();
    // A different formula is a different method: the earlier verification no longer covers it.
    const formulaChanged = p.formula !== undefined && p.formula !== own.formula;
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
        normDocumentId: p.normDocumentId,
        methodDocumentId: p.methodDocumentId,
        equipmentMapJson: p.equipmentMap ? JSON.stringify(p.equipmentMap) : undefined,
        verificationStatus: formulaChanged ? "NOT_VERIFIED" : undefined,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "FormulaTemplate",
      entityId: updated.id,
    });
    res.json({ ok: true, data: serializeTemplate(updated) });
  } catch (err) {
    errorHandler(err, req, res, () => {});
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
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

export default router;
