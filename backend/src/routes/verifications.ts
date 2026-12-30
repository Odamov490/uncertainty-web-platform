import { Router } from "express";
import { z } from "zod";
import {
  type LinkedProficiency,
  addDays,
  calcControlChart,
  evaluateEquipmentVerification,
  evaluateMethodVerification,
} from "../../../shared/src/index";
import { assertRefs, paging, requireLevel } from "../lib/crud";
import { name, parseJson, refId, text } from "../lib/fields";
import { conflict, forbidden, invalid, notFound, route } from "../lib/http";
import { nextNumber } from "../lib/numbering";
import { prisma } from "../lib/prisma";
import { type AuthRequest, labOf, logAudit, requireAuth } from "../middleware/auth";
import { blockEquipment } from "../services/nonconformity";
import { notify } from "../services/notify";
import { verificationWarnings } from "../services/warnings";
import { canReview, makeVerifyToken } from "../utils/auth";

const router = Router();
const today = () => new Date().toISOString().slice(0, 10);
const docDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Sanani kiriting").optional();
const performer = { select: { id: true, fullName: true, category: true, role: true } };

/** Invalid measurement data is the user's mistake, not a server failure. */
function evaluate<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err: any) {
    throw invalid(err?.message || "Hisoblab bo‘lmadi");
  }
}

function assertEditable(req: AuthRequest, doc: { status: string; performedById: string | null }) {
  requireLevel(req, "write");
  if (doc.status !== "DRAFT") throw conflict("Faqat qoralama holatidagi hujjat tahrirlanadi");
  if (!canReview(req.user!.role) && doc.performedById !== req.user!.sub) throw forbidden();
}

type Action = "submit" | "approve" | "reject" | "cancel";
/** Common rules of the workflow; returns the fields to store. */
function transition(req: AuthRequest, action: Action, doc: { status: string; performedById: string | null }) {
  const allowedFrom: Record<Action, string[]> = {
    submit: ["DRAFT"],
    approve: ["REVIEW"],
    reject: ["REVIEW"],
    cancel: ["DRAFT", "REVIEW", "APPROVED"],
  };
  if (!Object.hasOwn(allowedFrom, action)) throw invalid("Noma’lum amal");
  if (!allowedFrom[action].includes(doc.status)) {
    throw conflict(action === "submit" ? "Faqat qoralama tekshiruvga yuboriladi" : action === "cancel" ? "Hujjat allaqachon bekor qilingan" : "Hujjat tekshiruvda emas");
  }
  const user = req.user!;
  const own = doc.performedById === user.sub;
  requireLevel(req, "write");
  if (action === "submit" ? !(own || canReview(user.role)) : !canReview(user.role)) throw forbidden();
  const reason = z.string().trim().max(2000).default("").parse(req.body?.reason);
  if (action === "cancel" && reason.length < 3) throw invalid("Bekor qilish sababini yozing");
  const now = new Date();
  const data = {
    submit: { status: "REVIEW" as const },
    approve: { status: "APPROVED" as const, reviewedById: user.sub, approvedById: user.sub, approvedAt: now },
    reject: { status: "DRAFT" as const, reviewedById: user.sub },
    cancel: { status: "CANCELLED" as const },
  }[action];
  return { data, reason };
}

// =========================================================================
// EQUIPMENT VERIFICATIONS
// =========================================================================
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
  date: docDate,
  criteria: z.object({ rule: z.enum(["SIMPLE", "GUARD_BAND", "ILAC_G8"]).default("GUARD_BAND") }).default({}),
  data: z.object({
    points: z.array(equipmentPoint).max(500).optional(),
    comp: z.object({
      xLab: z.string(), xRef: z.string(), uLab: z.string().default(""), uRef: z.string().default(""), sigmaPt: z.string().default(""),
    }).optional(),
  }),
  referenceMaterialIds: z.array(z.string()).max(50).default([]),
  conclusionNote: text,
});
const eqInclude = {
  equipment: true,
  performedBy: performer,
  references: { include: { referenceMaterial: { select: { id: true, name: true, certificateNo: true, lotNo: true, validUntil: true, status: true } } } },
} as const;
const showEq = ({ criteriaJson, dataJson, resultJson, references, ...x }: any) => ({
  ...x,
  criteria: parseJson(criteriaJson, {}),
  data: parseJson(dataJson, {}),
  result: parseJson(resultJson, null),
  references: (references ?? []).map((r: any) => r.referenceMaterial),
});

async function eqFields(req: AuthRequest, p: z.infer<typeof equipmentVerificationSchema>) {
  const ids = [...new Set(p.referenceMaterialIds)];
  if ((await prisma.referenceMaterial.count({ where: { id: { in: ids }, laboratoryId: labOf(req) } })) !== ids.length) throw notFound("Etalon");
  const { result, conclusion } = evaluate(() => evaluateEquipmentVerification(p.type, p.criteria, p.data));
  return {
    ids,
    fields: {
      type: p.type,
      criteriaJson: JSON.stringify(p.criteria),
      dataJson: JSON.stringify(p.data),
      resultJson: JSON.stringify(result),
      conclusion,
      conclusionNote: p.conclusionNote,
    },
  };
}
async function findEq(req: AuthRequest) {
  const row = await prisma.equipmentVerification.findFirst({ where: { id: String(req.params.id), laboratoryId: labOf(req) }, include: eqInclude });
  if (!row) throw notFound("Verifikatsiya");
  return row;
}

router.get("/verifications/equipment", requireAuth, route<AuthRequest>(async (req, res) => {
  const equipmentId = typeof req.query.equipmentId === "string" ? req.query.equipmentId : undefined;
  const rows = await prisma.equipmentVerification.findMany({
    where: { laboratoryId: labOf(req), equipmentId }, orderBy: { createdAt: "desc" }, include: eqInclude, ...paging(req),
  });
  res.json({ ok: true, data: rows.map(showEq) });
}));
router.get("/verifications/equipment/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  const row = await findEq(req);
  const warnings = await verificationWarnings(row, { kind: "EQUIPMENT", id: row.equipmentId, name: row.equipment.name });
  res.json({ ok: true, data: { ...showEq(row), warnings } });
}));
router.post("/verifications/equipment", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const p = equipmentVerificationSchema.extend({ equipmentId: name("Uskunani tanlang") }).parse(req.body);
  await assertRefs(req, p, { equipmentId: "equipmentCatalog" });
  const { ids, fields } = await eqFields(req, p);
  const created = await prisma.equipmentVerification.create({
    data: {
      ...fields,
      laboratoryId: labOf(req),
      number: await nextNumber(labOf(req), "equipmentVerification"),
      equipmentId: p.equipmentId,
      date: p.date || today(),
      performedById: req.user!.sub,
      verifyToken: makeVerifyToken(),
      references: { create: ids.map((referenceMaterialId) => ({ referenceMaterialId })) },
    },
    include: eqInclude,
  });
  await logAudit({ userId: req.user!.sub, action: "CREATE", entityType: "EquipmentVerification", entityId: created.id, details: { number: created.number, conclusion: created.conclusion } });
  res.status(201).json({ ok: true, data: showEq(created) });
}));
router.put("/verifications/equipment/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  const existing = await findEq(req);
  assertEditable(req, existing);
  const p = equipmentVerificationSchema.parse(req.body);
  const { ids, fields } = await eqFields(req, p);
  const updated = await prisma.equipmentVerification.update({
    where: { id: existing.id },
    data: { ...fields, date: p.date, references: { deleteMany: {}, create: ids.map((referenceMaterialId) => ({ referenceMaterialId })) } },
    include: eqInclude,
  });
  await logAudit({ userId: req.user!.sub, action: "UPDATE", entityType: "EquipmentVerification", entityId: existing.id, details: { conclusion: updated.conclusion } });
  res.json({ ok: true, data: showEq(updated) });
}));

router.post("/verifications/equipment/:id/duplicate", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const src = await findEq(req);
  const copy = await prisma.equipmentVerification.create({
    data: {
      laboratoryId: src.laboratoryId,
      number: await nextNumber(src.laboratoryId, "equipmentVerification"),
      equipmentId: src.equipmentId, type: src.type, date: today(), performedById: req.user!.sub,
      criteriaJson: src.criteriaJson, dataJson: src.dataJson, resultJson: src.resultJson,
      conclusion: src.conclusion, conclusionNote: src.conclusionNote, verifyToken: makeVerifyToken(),
      references: { create: src.references.map((r) => ({ referenceMaterialId: r.referenceMaterialId })) },
    },
    include: eqInclude,
  });
  await logAudit({ userId: req.user!.sub, action: "DUPLICATE", entityType: "EquipmentVerification", entityId: copy.id, details: { source: src.number } });
  res.status(201).json({ ok: true, data: showEq(copy) });
}));

router.post("/verifications/equipment/:id/:action", requireAuth, route<AuthRequest>(async (req, res) => {
  const action = String(req.params.action) as Action;
  const doc = await findEq(req);
  const { data, reason } = transition(req, action, doc);
  const failed = doc.conclusion === "YAROQSIZ";
  await prisma.$transaction(async (tx) => {
    // The status condition stops a second simultaneous approval.
    const { count } = await tx.equipmentVerification.updateMany({ where: { id: doc.id, status: doc.status }, data });
    if (!count) throw conflict("Hujjat holati o‘zgargan, sahifani yangilang");
    if (action !== "approve") return;
    const verifiedAt = new Date(doc.date);
    const older = doc.equipment.lastVerifiedAt && doc.equipment.lastVerifiedAt > verifiedAt;
    await tx.equipmentCatalog.update({
      where: { id: doc.equipmentId },
      data: {
        // An old document approved late must not move the dates back or lift a newer block.
        ...(older ? {} : {
          lastVerifiedAt: verifiedAt,
          nextVerificationDue: addDays(verifiedAt, doc.equipment.verificationIntervalDays),
          ...(doc.equipment.status === "RETIRED" ? {} : { status: "ACTIVE" as const }),
        }),
        ...(failed ? { status: "BLOCKED" as const } : {}),
      },
    });
  });
  if (action === "submit") {
    await notify(doc.laboratoryId, { type: "REVIEW", title: `Tekshiruvga yuborildi: ${doc.number}`, body: doc.equipment.name, link: `/verification/equipment/${doc.id}` });
  }
  if (action === "approve" && failed) {
    await blockEquipment({
      laboratoryId: doc.laboratoryId, equipmentId: doc.equipmentId, sourceId: doc.id, failedAt: new Date(doc.date),
      description: `${doc.equipment.name}: ${doc.number} bo‘yicha yaroqsiz deb topildi`, userId: req.user!.sub,
    });
  }
  await logAudit({ userId: req.user!.sub, action: action.toUpperCase(), entityType: "EquipmentVerification", entityId: doc.id, details: { number: doc.number, conclusion: doc.conclusion, ...(reason ? { reason } : {}) } });
  res.json({ ok: true, data: showEq(await findEq(req)) });
}));

// =========================================================================
// METHOD VERIFICATIONS
// =========================================================================
const opt = z.string().max(100000).optional();
const methodVerificationSchema = z.object({
  methodTemplateId: refId,
  methodStandard: text,
  analyte: text,
  matrix: text,
  date: docDate,
  blocks: z.object({ repText: opt, groupsText: opt, trueText: opt, muRef: opt, uRef: opt, calText: opt, blankText: opt, proficiencyTestId: opt, referenceMaterialId: opt }),
  criteria: z.object({ sigmaR: opt, maxRsdPct: opt, maxRsdIpPct: opt, recMin: opt, recMax: opt, minR2: opt, maxLoq: opt, maxUPct: opt, includeBiasSe: opt }).default({}),
  conclusionNote: text,
});
const meInclude = { methodTemplate: { select: { id: true, key: true, name: true, formula: true, resultSymbol: true, resultUnit: true } }, performedBy: performer } as const;
const showMe = ({ blocksJson, criteriaJson, resultJson, ...x }: any) => ({
  ...x, blocks: parseJson(blocksJson, {}), criteria: parseJson(criteriaJson, {}), result: parseJson(resultJson, null),
});

async function linkedProficiency(req: AuthRequest, id?: string): Promise<LinkedProficiency | null> {
  if (!id) return null;
  const pt = await prisma.proficiencyTest.findFirst({ where: { id, laboratoryId: labOf(req) } });
  if (!pt) throw notFound("Malaka sinovi");
  const r = parseJson<{ z?: number | null; en?: number | null }>(pt.resultJson, {});
  return { number: pt.number, z: r.z ?? null, en: r.en ?? null, conclusion: pt.conclusion as LinkedProficiency["conclusion"] };
}
async function meFields(req: AuthRequest, p: z.infer<typeof methodVerificationSchema>) {
  await assertRefs(req, p, { methodTemplateId: "formulaTemplate" });
  if (p.blocks.referenceMaterialId) await assertRefs(req, p.blocks, { referenceMaterialId: "referenceMaterial" });
  const pt = await linkedProficiency(req, p.blocks.proficiencyTestId);
  const result = evaluate(() => evaluateMethodVerification(p.blocks, p.criteria, pt));
  return {
    methodTemplateId: p.methodTemplateId ?? null,
    methodStandard: p.methodStandard, analyte: p.analyte, matrix: p.matrix,
    blocksJson: JSON.stringify(p.blocks), criteriaJson: JSON.stringify(p.criteria), resultJson: JSON.stringify(result),
    conclusion: result.conclusion, conclusionNote: p.conclusionNote,
  };
}
async function findMe(req: AuthRequest) {
  const row = await prisma.methodVerification.findFirst({ where: { id: String(req.params.id), laboratoryId: labOf(req) }, include: meInclude });
  if (!row) throw notFound("Verifikatsiya");
  return row;
}

router.get("/verifications/method", requireAuth, route<AuthRequest>(async (req, res) => {
  const rows = await prisma.methodVerification.findMany({ where: { laboratoryId: labOf(req) }, orderBy: { createdAt: "desc" }, include: meInclude, ...paging(req) });
  res.json({ ok: true, data: rows.map(showMe) });
}));
router.get("/verifications/method/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  const row = await findMe(req);
  const warnings = await verificationWarnings(row, row.methodTemplate && { kind: "METHOD", id: row.methodTemplate.id, name: row.methodTemplate.name });
  res.json({ ok: true, data: { ...showMe(row), warnings } });
}));
router.post("/verifications/method", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const p = methodVerificationSchema.parse(req.body);
  const fields = await meFields(req, p);
  const created = await prisma.methodVerification.create({
    data: {
      ...fields, laboratoryId: labOf(req), number: await nextNumber(labOf(req), "methodVerification"),
      date: p.date || today(), performedById: req.user!.sub, verifyToken: makeVerifyToken(),
    },
    include: meInclude,
  });
  await logAudit({ userId: req.user!.sub, action: "CREATE", entityType: "MethodVerification", entityId: created.id, details: { number: created.number, conclusion: created.conclusion } });
  res.status(201).json({ ok: true, data: showMe(created) });
}));
router.put("/verifications/method/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  const existing = await findMe(req);
  assertEditable(req, existing);
  const p = methodVerificationSchema.parse(req.body);
  const updated = await prisma.methodVerification.update({ where: { id: existing.id }, data: { ...(await meFields(req, p)), date: p.date }, include: meInclude });
  await logAudit({ userId: req.user!.sub, action: "UPDATE", entityType: "MethodVerification", entityId: existing.id, details: { conclusion: updated.conclusion } });
  res.json({ ok: true, data: showMe(updated) });
}));
router.post("/verifications/method/:id/duplicate", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const s = await findMe(req);
  const copy = await prisma.methodVerification.create({
    data: {
      laboratoryId: s.laboratoryId, number: await nextNumber(s.laboratoryId, "methodVerification"),
      methodTemplateId: s.methodTemplateId, methodStandard: s.methodStandard, analyte: s.analyte, matrix: s.matrix,
      date: today(), performedById: req.user!.sub, blocksJson: s.blocksJson, criteriaJson: s.criteriaJson, resultJson: s.resultJson,
      conclusion: s.conclusion, conclusionNote: s.conclusionNote, verifyToken: makeVerifyToken(),
    },
    include: meInclude,
  });
  await logAudit({ userId: req.user!.sub, action: "DUPLICATE", entityType: "MethodVerification", entityId: copy.id, details: { source: s.number } });
  res.status(201).json({ ok: true, data: showMe(copy) });
}));

/** System templates are shared by all laboratories, so a verified one becomes the laboratory's own copy. */
async function ownTemplateId(templateId: string, laboratoryId: string): Promise<string> {
  const t = await prisma.formulaTemplate.findUniqueOrThrow({ where: { id: templateId } });
  if (t.laboratoryId) return t.id;
  const { id: _id, createdAt: _c, updatedAt: _u, ...fields } = t;
  const own = await prisma.formulaTemplate.upsert({
    where: { laboratoryId_key: { laboratoryId, key: t.key } },
    update: {},
    create: { ...fields, laboratoryId, isSystem: false },
  });
  // Everything of this laboratory that pointed to the shared template follows to the copy.
  await prisma.$transaction([
    prisma.protocol.updateMany({ where: { laboratoryId, templateId }, data: { templateId: own.id } }),
    prisma.scopeItem.updateMany({ where: { laboratoryId, methodTemplateId: templateId }, data: { methodTemplateId: own.id } }),
    prisma.uncertaintyBudget.updateMany({ where: { laboratoryId, methodTemplateId: templateId }, data: { methodTemplateId: own.id } }),
    prisma.methodVerification.updateMany({ where: { laboratoryId, methodTemplateId: templateId }, data: { methodTemplateId: own.id } }),
    prisma.controlSeries.updateMany({ where: { laboratoryId, methodTemplateId: templateId }, data: { methodTemplateId: own.id } }),
    prisma.authorization.updateMany({ where: { laboratoryId, kind: "METHOD", refId: templateId }, data: { refId: own.id } }),
  ]);
  return own.id;
}

router.post("/verifications/method/:id/:action", requireAuth, route<AuthRequest>(async (req, res) => {
  const action = String(req.params.action) as Action;
  const doc = await findMe(req);
  const { data, reason } = transition(req, action, doc);
  const templateId = action === "approve" && doc.methodTemplateId ? await ownTemplateId(doc.methodTemplateId, doc.laboratoryId) : null;
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.methodVerification.updateMany({ where: { id: doc.id, status: doc.status }, data });
    if (!count) throw conflict("Hujjat holati o‘zgargan, sahifani yangilang");
    if (!templateId || doc.conclusion === "SHARTLI") return;
    await tx.formulaTemplate.update({
      where: { id: templateId },
      data: doc.conclusion === "MUVOFIQ" ? { verificationStatus: "VERIFIED", lastVerifiedAt: new Date(doc.date) } : { verificationStatus: "NOT_VERIFIED" },
    });
  });
  if (action === "submit") {
    await notify(doc.laboratoryId, { type: "REVIEW", title: `Tekshiruvga yuborildi: ${doc.number}`, body: doc.methodTemplate?.name || doc.methodStandard, link: `/verification/method/${doc.id}` });
  }
  await logAudit({ userId: req.user!.sub, action: action.toUpperCase(), entityType: "MethodVerification", entityId: doc.id, details: { number: doc.number, conclusion: doc.conclusion, ...(reason ? { reason } : {}) } });
  res.json({ ok: true, data: showMe(await findMe(req)) });
}));

// =========================================================================
// CONTROL CHARTS (Shewhart)
// =========================================================================
const seriesSchema = z.object({
  equipmentId: refId,
  methodTemplateId: refId,
  referenceMaterialId: refId,
  name: name("Nazorat kartasi nomini kiriting"),
  unit: text,
  centerValue: z.number().finite().nullable().optional(),
  sdValue: z.number().positive("s musbat son bo‘lishi kerak").nullable().optional(),
  baselineCount: z.number().int().min(2, "Dastlabki nuqtalar soni kamida 2").max(200).default(10),
  rules: z.array(z.enum(["R1_3S", "R2_2OF3_2S", "R3_8_SIDE", "R4_6_DRIFT"])).min(1, "Kamida bitta qoida tanlang").optional(),
});
const seriesRefs = { equipmentId: "equipmentCatalog", methodTemplateId: "formulaTemplate", referenceMaterialId: "referenceMaterial" };
const seriesInclude = {
  equipment: { select: { id: true, name: true, code: true, unit: true } },
  methodTemplate: { select: { id: true, name: true } },
  referenceMaterial: { select: { id: true, name: true } },
  points: { orderBy: [{ date: "asc" as const }, { createdAt: "asc" as const }] },
};
const showSeries = ({ rules, ...s }: any) => ({ ...s, rules: rules.split(",") });
async function findSeries(req: AuthRequest) {
  const s = await prisma.controlSeries.findFirst({ where: { id: String(req.params.id), laboratoryId: labOf(req) }, include: seriesInclude });
  if (!s) throw notFound("Nazorat kartasi");
  return s;
}

router.get("/control-series", requireAuth, route<AuthRequest>(async (req, res) => {
  const rows = await prisma.controlSeries.findMany({ where: { laboratoryId: labOf(req) }, orderBy: { createdAt: "desc" }, include: seriesInclude });
  res.json({ ok: true, data: rows.map(showSeries) });
}));
router.post("/control-series", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const { rules, ...p } = seriesSchema.parse(req.body);
  await assertRefs(req, p, seriesRefs);
  const created = await prisma.controlSeries.create({ data: { ...p, laboratoryId: labOf(req), rules: rules?.join(",") }, include: seriesInclude });
  await logAudit({ userId: req.user!.sub, action: "CREATE", entityType: "ControlSeries", entityId: created.id, details: { name: created.name } });
  res.status(201).json({ ok: true, data: showSeries(created) });
}));
router.put("/control-series/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const s = await findSeries(req);
  const { rules, ...p } = seriesSchema.parse(req.body);
  await assertRefs(req, p, seriesRefs);
  await prisma.controlSeries.update({ where: { id: s.id }, data: { ...p, rules: rules?.join(",") } });
  await logAudit({
    userId: req.user!.sub, action: "UPDATE", entityType: "ControlSeries", entityId: s.id,
    details: { old: { center: s.centerValue, sd: s.sdValue, rules: s.rules }, new: { center: p.centerValue, sd: p.sdValue, rules } },
  });
  res.json({ ok: true, data: showSeries(await findSeries(req)) });
}));
router.post("/control-series/:id/points", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const series = await findSeries(req);
  const p = z.object({ date: docDate, value: z.number({ invalid_type_error: "Qiymatni kiriting", required_error: "Qiymatni kiriting" }).finite(), note: text }).parse(req.body);
  const date = p.date || today();
  // Points are judged in date order, so a value entered late lands in its own place.
  const at = series.points.filter((x) => x.date <= date).length;
  const values = series.points.map((x) => x.value);
  values.splice(at, 0, p.value);
  let violation = "";
  if (values.length >= 2) {
    const chart = calcControlChart(values, {
      center: series.centerValue ?? undefined, sd: series.sdValue ?? undefined, baselineCount: series.baselineCount, rules: series.rules.split(","),
    });
    violation = chart.violations.filter((v) => v.index === at).map((v) => v.rule).join(", ");
  }
  const point = await prisma.controlPoint.create({ data: { seriesId: series.id, date, value: p.value, note: p.note, violation, createdById: req.user!.sub } });
  if (violation) {
    await notify(series.laboratoryId, { type: "CONTROL_CHART", title: `Nazorat kartasida qoida buzildi: ${series.name}`, body: `${date.split("-").reverse().join(".")}: ${String(p.value).replace(".", ",")} ${series.unit}`, link: `/verification/control-charts?id=${series.id}` });
  }
  await logAudit({ userId: req.user!.sub, action: "ADD_POINT", entityType: "ControlSeries", entityId: series.id, details: { date, value: p.value, violation } });
  res.status(201).json({ ok: true, data: point });
}));
router.delete("/control-series/:id/points/:pointId", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const series = await findSeries(req);
  const point = series.points.find((x) => x.id === req.params.pointId);
  if (!point) throw notFound("Nuqta");
  await prisma.controlPoint.delete({ where: { id: point.id } });
  await logAudit({ userId: req.user!.sub, action: "DELETE_POINT", entityType: "ControlSeries", entityId: series.id, details: { date: point.date, value: point.value } });
  res.json({ ok: true });
}));
router.delete("/control-series/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const s = await findSeries(req);
  await prisma.controlSeries.delete({ where: { id: s.id } });
  await logAudit({ userId: req.user!.sub, action: "DELETE", entityType: "ControlSeries", entityId: s.id, details: { name: s.name, points: s.points.length } });
  res.json({ ok: true });
}));

export default router;
