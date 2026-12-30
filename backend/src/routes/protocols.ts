import { ProtocolStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import {
  CATEGORY_RANK,
  CorrelationPair,
  EquipmentItem,
  GumCalculationResult,
  calculateGum,
  parseNum,
} from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { nextNumber } from "../lib/numbering";
import { assertRefs, paging } from "../lib/crud";
import { refId } from "../lib/fields";
import { conflict, errorHandler, forbidden } from "../lib/http";
import { AuthRequest, labOf, logAudit, requireAuth, requireWrite } from "../middleware/auth";
import { notify } from "../services/notify";
import { protocolWarnings } from "../services/warnings";
import { generateProtocolPdfBuffer } from "../services/pdfService";
import { canReview, canWrite, makeVerifyToken } from "../utils/auth";

const router = Router();

const executorSchema = z.object({
  cat: z.string().min(1),
  name: z.string().min(1),
  signedAt: z.string().nullable().optional(),
});

const equipmentSchema = z.object({
  id: z.string().optional(),
  param: z.string(),
  name: z.string(),
  range: z.string().default(""),
  unit: z.string().default(""),
  error: z.string().default("0"),
  mode: z.enum(["abs", "pct"]).default("abs"),
  serialNumber: z.string().optional(),
});

const protocolPayloadSchema = z.object({
  date: z.string().optional(),
  product: z.string().default(""),
  normStd: z.string().default(""),
  methodStd: z.string().default(""),
  resultSymbol: z.string().min(1).default("X"),
  resultUnit: z.string().default("kPa"),
  formula: z.string().min(1).default("F*1000/(l*b)"),
  variables: z.array(z.string().min(1)).default(["F", "l", "b"]),
  meta: z.record(z.any()).default({}),
  equipment: z.array(equipmentSchema).default([]),
  rows: z.array(z.record(z.union([z.string(), z.number()]))).default([]),
  correlations: z.array(
      z.object({
        v1: z.string(),
        v2: z.string(),
        r: z.number().min(-1).max(1).nullable().optional(),
        auto: z.boolean().optional(),
      })
    ).default([]),
  executors: z.array(executorSchema).default([]),
  normMin: z.string().default(""),
  normMax: z.string().default(""),
  precisionMode: z.union([z.literal("auto"), z.string(), z.number()]).default("auto"),
  calcMode: z.enum(["legacy", "gum"]).optional(),
  coverageMethod: z.enum(["student_t", "table_g1"]).optional(),
  coverageDistribution: z.enum(["normal", "rectangular"]).optional(),
  coverageProbability: z.number().min(50).max(100).optional(),
  verification: z.any().optional().nullable(),
  templateId: refId,
  normDocumentId: refId,
  methodDocumentId: refId,
});
const protocolRefs = { templateId: "formulaTemplate", normDocumentId: "normativeDocument", methodDocumentId: "normativeDocument" };

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Registry equipment used in the protocol; needed later to assess the impact of a failed instrument. */
async function usedEquipment(laboratoryId: string, items: Array<{ id?: string }>) {
  const ids = [...new Set(items.map((e) => e.id).filter((x): x is string => Boolean(x)))];
  if (!ids.length) return [];
  const own = await prisma.equipmentCatalog.findMany({
    where: { laboratoryId, id: { in: ids } },
    select: { id: true },
  });
  return own.map((e) => ({ equipmentId: e.id }));
}

/** Identity and certificate of the instruments as they were on the day of approval. */
async function equipmentSnapshot(protocolId: string, equipmentJson: string): Promise<string> {
  const used = await prisma.protocolEquipment.findMany({ where: { protocolId }, include: { equipment: true } });
  const byId = new Map(used.map((u) => [u.equipmentId, u.equipment]));
  return JSON.stringify(
    safeJsonParse<EquipmentItem[]>(equipmentJson, []).map((e) => {
      const eq = e.id ? byId.get(e.id) : undefined;
      return eq
        ? { ...e, code: eq.code, serialNumber: eq.serialNumber, certificateNo: eq.certificateNo, calibratedAt: eq.calibratedAt, validUntil: eq.validUntil, status: eq.status }
        : e;
    })
  );
}

function tryCalculateResult(payload: {
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  variables: string[];
  meta: Record<string, any>;
  rows: Array<Record<string, string | number>>;
  correlations: CorrelationPair[];
  normMin: string;
  normMax: string;
  precisionMode: string;
  calcMode: string;
  coverageMethod: string;
  coverageDistribution: string;
  coverageProbability: number;
}): GumCalculationResult | null {
  try {
    if (!payload.variables.length || !payload.rows.length) return null;
    const numericMeta: Record<string, { unit: string; U: number; k: number; mode: "abs" | "pct" }> = {};
    for (const v of payload.variables) {
      const m = payload.meta[v] || {};
      numericMeta[v] = {
        unit: String(m.unit ?? ""),
        U: parseNum(m.U) || 0,
        k: parseNum(m.k) || 2,
        mode: m.mode === "pct" ? "pct" : "abs",
      };
    }
    const numericRows = payload.rows.map((r) => {
      const obj: Record<string, number> = {};
      for (const v of payload.variables) {
        obj[v] = parseNum(r[v]);
      }
      return obj;
    });
    const normMin = payload.normMin.trim() === "" ? null : parseNum(payload.normMin);
    const normMax = payload.normMax.trim() === "" ? null : parseNum(payload.normMax);
    const precisionMode =
      payload.precisionMode === "auto" ? "auto" : Number(payload.precisionMode);
    return calculateGum({
      resultSymbol: payload.resultSymbol,
      resultUnit: payload.resultUnit,
      formula: payload.formula,
      variables: payload.variables,
      meta: numericMeta,
      rows: numericRows,
      correlations: payload.correlations,
      normMin: Number.isFinite(normMin as number) ? normMin : null,
      normMax: Number.isFinite(normMax as number) ? normMax : null,
      precisionMode: Number.isFinite(precisionMode as number) ? precisionMode : "auto",
      calcMode: payload.calcMode === "legacy" ? "legacy" : "gum",
      coverageMethod: payload.coverageMethod === "table_g1" ? "table_g1" : "student_t",
      coverageDistribution: payload.coverageDistribution === "rectangular" ? "rectangular" : "normal",
      coverageProbability: payload.coverageProbability,
    });
  } catch {
    return null;
  }
}

function serializeProtocol(p: any) {
  const measurements = (p.measurements || [])
    .sort((a: any, b: any) => a.rowIndex - b.rowIndex)
    .map((m: any) => safeJsonParse<Record<string, string>>(m.valuesJson, {}));

  const executors = (p.executors || [])
    .sort((a: any, b: any) => a.rank - b.rank || a.name.localeCompare(b.name, "uz"))
    .map((e: any) => ({
      id: e.id,
      cat: e.category,
      name: e.name,
      rank: e.rank,
      signedAt: e.signedAt,
    }));

  return {
    id: p.id,
    code: p.code,
    date: p.date,
    product: p.product,
    normStd: p.normStd,
    methodStd: p.methodStd,
    templateId: p.templateId,
    normDocumentId: p.normDocumentId,
    methodDocumentId: p.methodDocumentId,
    overrideReason: p.overrideReason,
    status: p.status,
    resultSymbol: p.resultSymbol,
    resultUnit: p.resultUnit,
    formula: p.formula,
    variables: safeJsonParse<string[]>(p.variablesJson, []),
    meta: safeJsonParse<Record<string, any>>(p.metaJson, {}),
    equipment: safeJsonParse<EquipmentItem[]>(p.equipmentJson, []),
    correlations: safeJsonParse<Array<{ v1: string; v2: string; r?: number | null; auto?: boolean }>>(p.correlationsJson, []),
    rows: measurements,
    executors,
    normMin: p.normMin,
    normMax: p.normMax,
    precisionMode: p.precisionMode,
    calcMode: p.calcMode || "gum",
    coverageProbability: p.coverageProbability || 95.45,
    coverageMethod: p.coverageMethod,
    coverageDistribution: p.coverageDistribution || "normal",
    version: p.version || 1,
    revisions: p.revisions || [],
    verifyToken: p.verifyToken || null,
    verification: safeJsonParse<any>(p.verificationJson, null),
    lastResult: safeJsonParse<GumCalculationResult | null>(p.lastResultJson, null),
    createdBy: p.createdBy || null,
    updatedBy: p.updatedBy || null,
    reviewedBy: p.reviewedBy || null,
    approvedAt: p.approvedAt,
    auditLogs: (p.auditLogs || []).map((a: any) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      details: safeJsonParse(a.detailsJson, {}),
      createdAt: a.createdAt,
      user: a.user || null,
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status.toUpperCase() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const mine = req.query.mine === "1" || req.query.mine === "true";

    const where: any = { laboratoryId: labOf(req) };
    if (["DRAFT", "REVIEW", "APPROVED", "ARCHIVED", "CANCELLED"].includes(status)) {
      where.status = status as ProtocolStatus;
    }
    if (mine && req.user) {
      where.createdById = req.user.sub;
    }
    if (search) {
      where.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { product: { contains: search, mode: "insensitive" } },
        { normStd: { contains: search, mode: "insensitive" } },
        { methodStd: { contains: search, mode: "insensitive" } },
        { formula: { contains: search, mode: "insensitive" } },
      ];
    }

    const items = await prisma.protocol.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      ...paging(req),
      include: {
        createdBy: { select: { id: true, fullName: true, email: true, role: true } },
        executors: { orderBy: { rank: "asc" } },
        _count: { select: { measurements: true } },
      },
    });

    res.json({
      ok: true,
      data: items.map((p) => ({
        id: p.id,
        code: p.code,
        date: p.date,
        product: p.product,
        normStd: p.normStd,
        methodStd: p.methodStd,
        status: p.status,
        resultSymbol: p.resultSymbol,
        resultUnit: p.resultUnit,
        formula: p.formula,
        measurementCount: p._count.measurements,
        lastResult: safeJsonParse<GumCalculationResult | null>(p.lastResultJson, null),
        createdBy: p.createdBy,
        executors: p.executors.map((e) => ({ cat: e.category, name: e.name })),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
    });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.get("/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const item = await prisma.protocol.findFirst({
      where: { id, laboratoryId: labOf(req) },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
        createdBy: { select: { id: true, fullName: true, email: true, role: true } },
        updatedBy: { select: { id: true, fullName: true, email: true, role: true } },
        reviewedBy: { select: { id: true, fullName: true, email: true, role: true } },
        auditLogs: {
          orderBy: { createdAt: "desc" },
          take: 25,
          include: { user: { select: { id: true, fullName: true, role: true } } },
        },
        revisions: {
          orderBy: { version: "desc" },
          select: { id: true, version: true, reason: true, createdAt: true },
        },
      },
    });
    if (!item) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });
    res.json({ ok: true, data: { ...serializeProtocol(item), ...(await protocolWarnings(item.id)) } });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.post("/", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const parsed = protocolPayloadSchema.parse(req.body || {});
    const { variables, meta, equipment } = parsed;
    await assertRefs(req, parsed, protocolRefs);
    const rows = parsed.rows.length
      ? parsed.rows
      : [Object.fromEntries(variables.map((v) => [v, ""]))];
    const precisionMode = String(parsed.precisionMode || "auto");
    const lab = await prisma.laboratory.findUniqueOrThrow({ where: { id: labOf(req) } });
    const calcMode = parsed.calcMode ?? lab.calcMode;
    const coverageMethod = parsed.coverageMethod ?? lab.coverageMethod;
    const coverageDistribution = parsed.coverageDistribution ?? lab.coverageDistribution;
    const coverageProbability = parsed.coverageProbability ?? lab.coverageProbability;
    const lastResult = tryCalculateResult({
      calcMode,
      coverageMethod,
      coverageDistribution,
      coverageProbability,
      resultSymbol: parsed.resultSymbol,
      resultUnit: parsed.resultUnit,
      formula: parsed.formula,
      variables,
      meta,
      rows,
      correlations: parsed.correlations,
      normMin: parsed.normMin,
      normMax: parsed.normMax,
      precisionMode,
    });

    const code = await nextNumber(labOf(req), "protocol");
    const created = await prisma.protocol.create({
      data: {
        laboratoryId: labOf(req),
        calcMode,
        coverageMethod,
        coverageDistribution,
        coverageProbability,
        usedEquipment: { create: await usedEquipment(labOf(req), equipment) },
        templateId: parsed.templateId,
        normDocumentId: parsed.normDocumentId,
        methodDocumentId: parsed.methodDocumentId,
        code,
        date: parsed.date || new Date().toISOString().slice(0, 10),
        product: parsed.product,
        normStd: parsed.normStd,
        methodStd: parsed.methodStd,
        status: "DRAFT",
        resultSymbol: parsed.resultSymbol,
        resultUnit: parsed.resultUnit,
        formula: parsed.formula,
        variablesJson: JSON.stringify(variables),
        metaJson: JSON.stringify(meta),
        equipmentJson: JSON.stringify(equipment),
        correlationsJson: JSON.stringify(parsed.correlations),
        normMin: parsed.normMin,
        normMax: parsed.normMax,
        precisionMode,
        verifyToken: makeVerifyToken(),
        equipmentSnapshotJson: JSON.stringify(equipment),
        verificationJson: parsed.verification ? JSON.stringify(parsed.verification) : null,
        lastResultJson: lastResult ? JSON.stringify(lastResult) : null,
        payloadJson: JSON.stringify(req.body || {}),
        createdById: req.user?.sub,
        updatedById: req.user?.sub,
        measurements: {
          create: rows.map((row, idx) => ({
            rowIndex: idx,
            valuesJson: JSON.stringify(
              Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")]))
            ),
          })),
        },
        executors: {
          create: parsed.executors.map((e) => ({
            category: e.cat,
            name: e.name,
            rank: CATEGORY_RANK[e.cat] ?? 99,
            signedAt: e.signedAt ? new Date(e.signedAt) : null,
          })),
        },
      },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
        createdBy: { select: { id: true, fullName: true, email: true, role: true } },
      },
    });

    await logAudit({
      protocolId: created.id,
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "Protocol",
      entityId: created.id,
      details: { code: created.code, product: created.product },
    });

    res.status(201).json({ ok: true, data: serializeProtocol(created) });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.put("/:id", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.protocol.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!existing) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });
    if (existing.status !== "DRAFT") {
      return res.status(409).json({
        ok: false,
        error: "Faqat qoralama tahrirlanadi. Tasdiqlangan bayonnoma uchun yangi versiya oching.",
      });
    }
    if (!canReview(req.user!.role) && existing.createdById !== req.user!.sub) throw forbidden();

    const parsed = protocolPayloadSchema.parse(req.body || {});
    await assertRefs(req, parsed, protocolRefs);
    const precisionMode = String(parsed.precisionMode || "auto");
    const calcMode = parsed.calcMode ?? existing.calcMode;
    const coverageMethod = parsed.coverageMethod ?? existing.coverageMethod;
    const coverageDistribution = parsed.coverageDistribution ?? existing.coverageDistribution;
    const coverageProbability = parsed.coverageProbability ?? existing.coverageProbability;
    const lastResult = tryCalculateResult({
      calcMode,
      coverageMethod,
      coverageDistribution,
      coverageProbability,
      resultSymbol: parsed.resultSymbol,
      resultUnit: parsed.resultUnit,
      formula: parsed.formula,
      variables: parsed.variables,
      meta: parsed.meta,
      rows: parsed.rows,
      correlations: parsed.correlations,
      normMin: parsed.normMin,
      normMax: parsed.normMax,
      precisionMode,
    });

    const used = await usedEquipment(labOf(req), parsed.equipment);
    const updated = await prisma.$transaction(async (tx) => {
      await tx.protocolMeasurement.deleteMany({ where: { protocolId: id } });
      await tx.protocolExecutor.deleteMany({ where: { protocolId: id } });

      return tx.protocol.update({
        where: { id },
        data: {
          calcMode,
          coverageMethod,
          usedEquipment: { deleteMany: {}, create: used },
          templateId: parsed.templateId,
          normDocumentId: parsed.normDocumentId,
          methodDocumentId: parsed.methodDocumentId,
          coverageDistribution,
          coverageProbability,
          equipmentSnapshotJson: JSON.stringify(parsed.equipment),
          date: parsed.date || existing.date,
          product: parsed.product,
          normStd: parsed.normStd,
          methodStd: parsed.methodStd,
          resultSymbol: parsed.resultSymbol,
          resultUnit: parsed.resultUnit,
          formula: parsed.formula,
          variablesJson: JSON.stringify(parsed.variables),
          metaJson: JSON.stringify(parsed.meta),
          equipmentJson: JSON.stringify(parsed.equipment),
          correlationsJson: JSON.stringify(parsed.correlations),
          normMin: parsed.normMin,
          normMax: parsed.normMax,
          precisionMode,
          verificationJson: parsed.verification ? JSON.stringify(parsed.verification) : null,
          lastResultJson: lastResult ? JSON.stringify(lastResult) : null,
          payloadJson: JSON.stringify(req.body || {}),
          updatedById: req.user?.sub,
          measurements: {
            create: parsed.rows.map((row, idx) => ({
              rowIndex: idx,
              valuesJson: JSON.stringify(
                Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")]))
              ),
            })),
          },
          executors: {
            create: parsed.executors.map((e) => ({
              category: e.cat,
              name: e.name,
              rank: CATEGORY_RANK[e.cat] ?? 99,
              signedAt: e.signedAt ? new Date(e.signedAt) : null,
            })),
          },
        },
        include: {
          measurements: { orderBy: { rowIndex: "asc" } },
          executors: { orderBy: { rank: "asc" } },
          createdBy: { select: { id: true, fullName: true, email: true, role: true } },
          updatedBy: { select: { id: true, fullName: true, email: true, role: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true, role: true } },
          auditLogs: {
            orderBy: { createdAt: "desc" },
            take: 25,
            include: { user: { select: { id: true, fullName: true, role: true } } },
          },
        },
      });
    });

    await logAudit({
      protocolId: updated.id,
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "Protocol",
      entityId: updated.id,
    });

    res.json({ ok: true, data: { ...serializeProtocol(updated), ...(await protocolWarnings(id)) } });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.post("/:id/duplicate", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const src = await prisma.protocol.findFirst({
      where: { id, laboratoryId: labOf(req) },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
      },
    });
    if (!src) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const code = await nextNumber(labOf(req), "protocol");
    const copy = await prisma.protocol.create({
      data: {
        laboratoryId: labOf(req),
        coverageMethod: src.coverageMethod,
        templateId: src.templateId,
        normDocumentId: src.normDocumentId,
        methodDocumentId: src.methodDocumentId,
        usedEquipment: {
          create: await usedEquipment(labOf(req), safeJsonParse<EquipmentItem[]>(src.equipmentJson, [])),
        },
        coverageDistribution: src.coverageDistribution,
        coverageProbability: src.coverageProbability,
        calcMode: src.calcMode,
        equipmentSnapshotJson: src.equipmentSnapshotJson,
        verifyToken: makeVerifyToken(),
        code,
        date: new Date().toISOString().slice(0, 10),
        product: src.product ? `${src.product} (nusxa)` : "Nusxa bayonnoma",
        normStd: src.normStd,
        methodStd: src.methodStd,
        status: "DRAFT",
        resultSymbol: src.resultSymbol,
        resultUnit: src.resultUnit,
        formula: src.formula,
        variablesJson: src.variablesJson,
        metaJson: src.metaJson,
        equipmentJson: src.equipmentJson,
        correlationsJson: src.correlationsJson,
        normMin: src.normMin,
        normMax: src.normMax,
        precisionMode: src.precisionMode,
        verificationJson: src.verificationJson,
        lastResultJson: src.lastResultJson,
        payloadJson: src.payloadJson,
        createdById: req.user?.sub,
        updatedById: req.user?.sub,
        measurements: {
          create: src.measurements.map((m) => ({
            rowIndex: m.rowIndex,
            valuesJson: m.valuesJson,
          })),
        },
        executors: {
          create: src.executors.map((e) => ({
            category: e.category,
            name: e.name,
            rank: e.rank,
          })),
        },
      },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
        createdBy: { select: { id: true, fullName: true, email: true, role: true } },
      },
    });

    await logAudit({
      protocolId: copy.id,
      userId: req.user?.sub,
      action: "DUPLICATE",
      entityType: "Protocol",
      entityId: copy.id,
      details: { sourceId: src.id, sourceCode: src.code },
    });

    res.status(201).json({ ok: true, data: serializeProtocol(copy) });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.post("/:id/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const { status, reason } = z
      .object({
        status: z.enum(["DRAFT", "REVIEW", "APPROVED", "ARCHIVED", "CANCELLED"]),
        reason: z.string().trim().default(""),
      })
      .parse(req.body);
    const existing = await prisma.protocol.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!existing) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const role = req.user!.role;
    const isOwner = existing.createdById === req.user!.sub;
    const allowed: Record<string, boolean> = {
      "DRAFT>REVIEW": canReview(role) || (canWrite(role) && isOwner),
      "REVIEW>APPROVED": canReview(role),
      "REVIEW>DRAFT": canReview(role) || isOwner,
      "APPROVED>DRAFT": canReview(role),
      "DRAFT>CANCELLED": canReview(role),
      "REVIEW>CANCELLED": canReview(role),
      "APPROVED>CANCELLED": canReview(role),
      "DRAFT>ARCHIVED": role === "ADMIN",
      "REVIEW>ARCHIVED": role === "ADMIN",
      "APPROVED>ARCHIVED": role === "ADMIN",
    };
    const transition = `${existing.status}>${status}`;
    if (!(transition in allowed)) {
      return res.status(409).json({ ok: false, error: "Bu holatga o‘tkazib bo‘lmaydi" });
    }
    if (!allowed[transition]) {
      return res.status(403).json({ ok: false, error: "Ushbu amal uchun ruxsat yetarli emas" });
    }
    if (status === "APPROVED" && !existing.lastResultJson) {
      return res.status(409).json({ ok: false, error: "Hisoblanmagan bayonnomani tasdiqlab bo‘lmaydi" });
    }

    if (status === "CANCELLED" && reason.length < 3) {
      return res.status(400).json({ ok: false, error: "Bekor qilish sababini yozing" });
    }
    let snapshot: string | undefined;
    if (status === "APPROVED") {
      const { warnings } = await protocolWarnings(id);
      const blocked = warnings.filter((w) => w.code === "EQUIPMENT_BLOCKED");
      if (blocked.length && reason.length < 3) {
        throw conflict(`${blocked.map((w) => w.message).join("; ")}. Baribir tasdiqlash uchun sababini yozing.`, "BLOCKED_EQUIPMENT");
      }
      snapshot = await equipmentSnapshot(id, existing.equipmentJson);
    }

    const newRevision = transition === "APPROVED>DRAFT";
    if (newRevision && reason.length < 3) {
      return res.status(400).json({ ok: false, error: "Yangi versiya ochish sababini yozing" });
    }
    if (newRevision) {
      const before = await prisma.protocol.findUniqueOrThrow({
        where: { id },
        include: { measurements: true, executors: true },
      });
      await prisma.protocolRevision.create({
        data: {
          protocolId: id,
          version: existing.version,
          snapshotJson: JSON.stringify(before),
          changedById: req.user!.sub,
          reason,
        },
      });
    }

    const updated = await prisma.protocol.update({
      where: { id },
      data: {
        status,
        equipmentSnapshotJson: snapshot,
        overrideReason: status === "APPROVED" ? reason : newRevision ? "" : undefined,
        updatedById: req.user?.sub,
        version: newRevision ? { increment: 1 } : undefined,
        reviewedById:
          status === "APPROVED" ? req.user?.sub : newRevision ? null : existing.reviewedById,
        approvedById:
          status === "APPROVED" ? req.user?.sub : newRevision ? null : existing.approvedById,
        approvedAt: status === "APPROVED" ? new Date() : newRevision ? null : existing.approvedAt,
      },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
        createdBy: { select: { id: true, fullName: true, email: true, role: true } },
        reviewedBy: { select: { id: true, fullName: true, email: true, role: true } },
        auditLogs: {
          orderBy: { createdAt: "desc" },
          take: 25,
          include: { user: { select: { id: true, fullName: true, role: true } } },
        },
        revisions: {
          orderBy: { version: "desc" },
          select: { id: true, version: true, reason: true, createdAt: true },
        },
      },
    });

    if (status === "REVIEW") {
      await notify(labOf(req), { type: "REVIEW", title: `Tekshiruvga yuborildi: ${updated.code}`, body: updated.product, link: `/protocols/${id}` });
    } else if (transition === "REVIEW>DRAFT" || status === "APPROVED") {
      await notify(
        labOf(req),
        { type: "REVIEW", title: `${status === "APPROVED" ? "Tasdiqlandi" : "Qaytarildi"}: ${updated.code}`, body: reason, link: `/protocols/${id}` },
        { userIds: [existing.createdById], reviewers: false }
      );
    }
    await logAudit({
      protocolId: updated.id,
      userId: req.user?.sub,
      action: `STATUS_${status}`,
      entityType: "Protocol",
      entityId: updated.id,
      details: { from: existing.status, to: status, ...(reason ? { reason } : {}) },
    });

    res.json({ ok: true, data: { ...serializeProtocol(updated), ...(await protocolWarnings(id)) } });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.get("/:id/pdf", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const item = await prisma.protocol.findFirst({
      where: { id, laboratoryId: labOf(req) },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
        laboratory: true,
      },
    });
    if (!item) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const pdfBuffer = await generateProtocolPdfBuffer({
      laboratory: item.laboratory,
      version: item.version,
      code: item.code,
      date: item.date,
      product: item.product,
      normStd: item.normStd,
      methodStd: item.methodStd,
      status: item.status,
      resultSymbol: item.resultSymbol,
      resultUnit: item.resultUnit,
      formula: item.formula,
      variables: safeJsonParse<string[]>(item.variablesJson, []),
      meta: safeJsonParse<Record<string, any>>(item.metaJson, {}),
      equipment: safeJsonParse<EquipmentItem[]>(item.equipmentJson, []),
      rows: item.measurements.map((m) => safeJsonParse<Record<string, string>>(m.valuesJson, {})),
      normMin: item.normMin,
      normMax: item.normMax,
      executors: item.executors.map((e) => ({ category: e.category, name: e.name })),
      lastResult: safeJsonParse<GumCalculationResult | null>(item.lastResultJson, null),
    });

    await logAudit({
      protocolId: item.id,
      userId: req.user?.sub,
      action: "EXPORT_PDF",
      entityType: "Protocol",
      entityId: item.id,
    });

    const slug = (item.code || "bayonnoma").replace(/[^\w\-]+/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="Bayonnoma_${slug}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.delete("/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.protocol.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!existing) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const isOwnerDraft =
      existing.createdById === req.user?.sub && existing.status === "DRAFT";
    if (req.user?.role !== "ADMIN" && !isOwnerDraft) {
      return res.status(403).json({ ok: false, error: "O‘chirish uchun ruxsat yo‘q" });
    }
    if (existing.status === "APPROVED" || existing.version > 1) {
      return res.status(409).json({
        ok: false,
        error: "Tasdiqlangan bayonnoma o‘chirilmaydi, uni arxivlang",
      });
    }

    await prisma.protocol.delete({ where: { id } });
    await logAudit({
      userId: req.user?.sub,
      action: "DELETE",
      entityType: "Protocol",
      entityId: id,
      details: { code: existing.code },
    });
    res.json({ ok: true });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

export default router;
