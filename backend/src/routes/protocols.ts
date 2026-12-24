import { ProtocolStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import {
  CATEGORY_RANK,
  EquipmentItem,
  FORMULA_PRESETS,
  GumCalculationResult,
  calculateGum,
  parseNum,
} from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { AuthRequest, logAudit, requireAuth, requireRoles } from "../middleware/auth";
import { generateProtocolPdfBuffer } from "../services/pdfService";
import { makeVerifyToken } from "../utils/auth";

const router = Router();

const executorSchema = z.object({
  cat: z.string().min(1),
  name: z.string().min(1),
  signedAt: z.string().nullable().optional(),
});

const equipmentSchema = z.object({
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
  correlations: z.array(z.object({ v1: z.string(), v2: z.string() })).default([]),
  executors: z.array(executorSchema).default([]),
  normMin: z.string().default(""),
  normMax: z.string().default(""),
  precisionMode: z.union([z.literal("auto"), z.string(), z.number()]).default("auto"),
  verification: z.any().optional().nullable(),
});

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function tryCalculateResult(payload: {
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  variables: string[];
  meta: Record<string, any>;
  rows: Array<Record<string, string | number>>;
  correlations: Array<{ v1: string; v2: string }>;
  normMin: string;
  normMax: string;
  precisionMode: string;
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
    version: p.version || 1,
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

async function generateProtocolCode(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.protocol.count();
  const rand = Math.floor(100 + Math.random() * 900);
  return `SLM-${year}-${String(count + 1).padStart(4, "0")}-${rand}`;
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status.toUpperCase() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const mine = req.query.mine === "1" || req.query.mine === "true";

    const where: any = {};
    if (["DRAFT", "REVIEW", "APPROVED", "ARCHIVED"].includes(status)) {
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
      take: 100,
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
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.get("/:id", requireAuth, async (req, res) => {
  try {
    const id = String(req.params.id);
    const item = await prisma.protocol.findUnique({
      where: { id },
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
    if (!item) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });
    res.json({ ok: true, data: serializeProtocol(item) });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.post("/", requireAuth, requireRoles("ADMIN", "ENGINEER"), async (req: AuthRequest, res) => {
  try {
    const defaultPreset = FORMULA_PRESETS[0];
    const parsed = protocolPayloadSchema.parse(req.body || {});
    const variables = parsed.variables.length ? parsed.variables : defaultPreset.variables;
    const rows = parsed.rows.length ? parsed.rows : defaultPreset.rows;
    const meta = Object.keys(parsed.meta).length ? parsed.meta : defaultPreset.meta;
    const equipment = parsed.equipment.length ? parsed.equipment : defaultPreset.equipment;
    const precisionMode = String(parsed.precisionMode || "auto");
    const lastResult = tryCalculateResult({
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

    const code = await generateProtocolCode();
    const created = await prisma.protocol.create({
      data: {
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
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Saqlashda xato" });
  }
});

router.put("/:id", requireAuth, requireRoles("ADMIN", "ENGINEER"), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.protocol.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });
    if (existing.status === "APPROVED" && req.user?.role !== "ADMIN") {
      return res.status(403).json({
        ok: false,
        error: "Tasdiqlangan bayonnomani faqat ADMIN tahrirlashi mumkin",
      });
    }

    const parsed = protocolPayloadSchema.parse(req.body || {});
    const precisionMode = String(parsed.precisionMode || "auto");
    const lastResult = tryCalculateResult({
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

    const updated = await prisma.$transaction(async (tx) => {
      await tx.protocolMeasurement.deleteMany({ where: { protocolId: id } });
      await tx.protocolExecutor.deleteMany({ where: { protocolId: id } });

      return tx.protocol.update({
        where: { id },
        data: {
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

    res.json({ ok: true, data: serializeProtocol(updated) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yangilashda xato" });
  }
});

router.post("/:id/duplicate", requireAuth, requireRoles("ADMIN", "ENGINEER"), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const src = await prisma.protocol.findUnique({
      where: { id },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
      },
    });
    if (!src) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const code = await generateProtocolCode();
    const copy = await prisma.protocol.create({
      data: {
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
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Nusxalashda xato" });
  }
});

router.post("/:id/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const { status } = z
      .object({ status: z.enum(["DRAFT", "REVIEW", "APPROVED", "ARCHIVED"]) })
      .parse(req.body);
    const existing = await prisma.protocol.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const role = req.user!.role;
    if (status === "REVIEW" && !["ADMIN", "ENGINEER"].includes(role)) {
      return res.status(403).json({ ok: false, error: "Tekshiruvga yuborish uchun ruxsat yo‘q" });
    }
    if (status === "APPROVED" && !["ADMIN", "REVIEWER"].includes(role)) {
      return res.status(403).json({ ok: false, error: "Tasdiqlash faqat REVIEWER yoki ADMIN uchun" });
    }
    if (status === "ARCHIVED" && role !== "ADMIN") {
      return res.status(403).json({ ok: false, error: "Arxivlash faqat ADMIN uchun" });
    }

    const updated = await prisma.protocol.update({
      where: { id },
      data: {
        status,
        updatedById: req.user?.sub,
        reviewedById: status === "APPROVED" ? req.user?.sub : existing.reviewedById,
        approvedAt: status === "APPROVED" ? new Date() : existing.approvedAt,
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
      },
    });

    await logAudit({
      protocolId: updated.id,
      userId: req.user?.sub,
      action: `STATUS_${status}`,
      entityType: "Protocol",
      entityId: updated.id,
      details: { from: existing.status, to: status },
    });

    res.json({ ok: true, data: serializeProtocol(updated) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Holatni o‘zgartirishda xato" });
  }
});

router.get("/:id/pdf", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const item = await prisma.protocol.findUnique({
      where: { id },
      include: {
        measurements: { orderBy: { rowIndex: "asc" } },
        executors: { orderBy: { rank: "asc" } },
      },
    });
    if (!item) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const pdfBuffer = await generateProtocolPdfBuffer({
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
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "PDF yaratishda xato" });
  }
});

router.delete("/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.protocol.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });

    const isOwnerDraft =
      existing.createdById === req.user?.sub && existing.status === "DRAFT";
    if (req.user?.role !== "ADMIN" && !isOwnerDraft) {
      return res.status(403).json({ ok: false, error: "O‘chirish uchun ruxsat yo‘q" });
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
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "O‘chirishda xato" });
  }
});

export default router;
