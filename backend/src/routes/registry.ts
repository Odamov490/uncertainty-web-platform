import { Router } from "express";
import { z } from "zod";
import { CONTROL_RULES, addDays, calcBudget, dueState } from "../../../shared/src/index";
import { crudRouter, requireLevel } from "../lib/crud";
import { dateField, name, num, parseJson, refId, requiredDate, text } from "../lib/fields";
import { conflict, invalid, notFound, route } from "../lib/http";
import { prisma } from "../lib/prisma";
import { getSettings, settingsOf } from "../lib/settings";
import { type AuthRequest, labOf, logAudit, requireAuth } from "../middleware/auth";
import { syncConfirmations } from "../services/confirmations";
import { blockEquipment } from "../services/nonconformity";
import { notify } from "../services/notify";
import { removeFile, sendFile, storeFile, uploadFile } from "../services/uploads";

const router = Router();
const person = { select: { id: true, fullName: true, category: true } };
const equipmentBrief = { select: { id: true, code: true, name: true, serialNumber: true, status: true } };

async function assertUser(req: AuthRequest, id: string | null | undefined) {
  if (id && !(await prisma.user.findFirst({ where: { id, laboratoryId: labOf(req) }, select: { id: true } }))) {
    throw notFound("Xodim");
  }
}

// ---------------------------------------------------------------- locations
router.use("/locations", crudRouter({
  model: "location",
  entity: "Location",
  label: "Xona",
  orderBy: { name: "asc" },
  search: ["name"],
  schema: z.object({ name: name("Xona nomini kiriting"), tempMin: num, tempMax: num, humidityMin: num, humidityMax: num, notes: text }),
  include: { _count: { select: { equipment: true } } },
  toData: (b, _req, old) => {
    const v = { ...old, ...b };
    for (const [lo, hi, what] of [["tempMin", "tempMax", "Harorat"], ["humidityMin", "humidityMax", "Namlik"]]) {
      if (v[lo] != null && v[hi] != null && v[lo] > v[hi]) throw invalid(`${what}: quyi chegara yuqorisidan katta`);
    }
    return b;
  },
}));

// ------------------------------------------------------ metrological records
const recordSchema = z.object({
  equipmentId: name("Uskunani tanlang"),
  typeCode: name("Tasdiqlash turini tanlang"),
  performedBy: text,
  certificateNo: text,
  performedAt: requiredDate,
  validUntil: dateField,
  conformity: z.enum(["MUVOFIQ", "MUVOFIQ_EMAS", "SHARTLI"], { required_error: "Xulosani tanlang", invalid_type_error: "Xulosani tanlang" }),
  correction: z.array(z.object({ point: text, correction: text, uncertainty: text })).max(200).optional(),
  notes: text,
});

router.post("/metrological-records/:id/attachment", requireAuth, uploadFile, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const row = await prisma.metrologicalRecord.findFirst({ where: { id: String(req.params.id), laboratoryId: labOf(req) } });
  if (!row) throw notFound("Metrologik yozuv");
  const file = await storeFile(labOf(req), req.file);
  await prisma.metrologicalRecord.update({ where: { id: row.id }, data: file });
  await removeFile(row.attachmentPath);
  await logAudit({ userId: req.user!.sub, action: "UPLOAD", entityType: "MetrologicalRecord", entityId: row.id, details: { file: file.attachmentName } });
  res.json({ ok: true, data: { attachmentName: file.attachmentName } });
}));

router.get("/metrological-records/:id/attachment", requireAuth, route<AuthRequest>(async (req, res) => {
  const row = await prisma.metrologicalRecord.findFirst({ where: { id: String(req.params.id), laboratoryId: labOf(req) } });
  if (!row) throw notFound("Fayl");
  await sendFile(res, row.attachmentPath, row.attachmentName);
}));

router.use("/metrological-records", crudRouter({
  model: "metrologicalRecord",
  entity: "MetrologicalRecord",
  label: "Metrologik yozuv",
  orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }],
  search: ["certificateNo", "performedBy"],
  filters: ["equipmentId", "typeCode"],
  schema: recordSchema,
  include: { equipment: equipmentBrief },
  refs: { equipmentId: "equipmentCatalog" },
  toData: async ({ correction, ...b }, req, old) => {
    const type = (await settingsOf(req)).confirmationTypes.find((t) => t.code === (b.typeCode ?? old?.typeCode));
    if (!old && !type) throw invalid("Bunday tasdiqlash turi sozlamalarda yo‘q");
    if (type?.requiresCertificate && !(b.certificateNo ?? old?.certificateNo)) throw invalid(`“${type.name}” uchun sertifikat raqami kerak`);
    const performedAt: Date = b.performedAt ?? old.performedAt;
    if (!old && b.validUntil === undefined && type) b.validUntil = addDays(performedAt, type.intervalDays);
    const validUntil = b.validUntil === undefined ? old?.validUntil : b.validUntil;
    if (validUntil && validUntil < performedAt) throw invalid("Amal qilish muddati bajarilgan sanadan oldin bo‘lmasin");
    if (old && b.equipmentId && b.equipmentId !== old.equipmentId) throw conflict("Yozuvni boshqa uskunaga ko‘chirib bo‘lmaydi");
    return {
      ...b,
      ...(correction ? { correctionDataJson: JSON.stringify(correction) } : {}),
      ...(old ? {} : { createdById: req.user!.sub }),
    };
  },
  after: async (row, req, before) => {
    await syncConfirmations(row.equipmentId);
    if (row.conformity === "MUVOFIQ_EMAS" && before?.conformity !== "MUVOFIQ_EMAS") {
      await blockEquipment({
        laboratoryId: row.laboratoryId,
        equipmentId: row.equipmentId,
        sourceId: row.id,
        failedAt: row.performedAt,
        description: `${row.equipment.name}: metrologik tasdiqlash natijasi muvofiq emas`,
        userId: req.user!.sub,
      });
    }
  },
  beforeRemove: async (row) => {
    if (await prisma.nonconformityCase.count({ where: { sourceId: row.id } })) {
      throw conflict("Bu yozuv bo‘yicha nomuvofiqlik ochilgan, uni o‘chirib bo‘lmaydi");
    }
    await removeFile(row.attachmentPath);
  },
  serialize: ({ correctionDataJson, attachmentPath, ...r }) => ({
    ...r,
    correction: parseJson<unknown[]>(correctionDataJson, []),
    hasAttachment: Boolean(attachmentPath),
  }),
}));

// ------------------------------------------------------ reference materials
router.use("/reference-materials", crudRouter({
  model: "referenceMaterial",
  entity: "ReferenceMaterial",
  label: "Etalon yoki standart namuna",
  orderBy: { name: "asc" },
  search: ["name", "producer", "lotNo", "certificateNo"],
  filters: ["kind"],
  schema: z.object({
    kind: z.enum(["CRM", "ETALON", "ISH_STANDARTI"]),
    name: name("Nomini kiriting"),
    producer: text, lotNo: text, certificateNo: text, certifiedValue: text, unit: text, expandedUncertainty: text,
    k: z.string().trim().default("2"),
    validUntil: dateField,
    storageNote: text,
    quantityRemaining: text,
    status: z.enum(["ACTIVE", "EXPIRED", "DEPLETED"]).default("ACTIVE"),
  }),
  toData: (b, _req, old) => {
    // An extended certificate makes an expired material usable again.
    const due = b.validUntil === undefined ? old?.validUntil : b.validUntil;
    const status = b.status ?? old?.status ?? "ACTIVE";
    return status === "DEPLETED" ? b : { ...b, status: dueState([due], [0]) === "EXPIRED" ? "EXPIRED" : "ACTIVE" };
  },
  serialize: async (r, req) => ({ ...r, dueState: dueState([r.validUntil], (await settingsOf(req)).reminderDays) }),
}));

// ------------------------------------------------------ normative documents
router.use("/normative-documents", crudRouter({
  model: "normativeDocument",
  entity: "NormativeDocument",
  label: "Normativ hujjat",
  orderBy: { code: "asc" },
  search: ["code", "title"],
  filters: ["status", "docType"],
  schema: z.object({
    code: name("Hujjat belgisini kiriting"),
    title: text,
    docType: z.enum(["GOST", "ISO", "ILI_STANDARTI", "USLUB", "ICHKI"]),
    status: z.enum(["ACTIVE", "CANCELLED", "REPLACED"]).default("ACTIVE"),
    effectiveFrom: dateField,
    cancelledAt: dateField,
    replacedById: refId,
    url: z.string().trim().max(2000).regex(/^(https?:\/\/.*)?$/i, "Havola http:// yoki https:// bilan boshlansin").default(""),
    notes: text,
  }),
  include: { replacedBy: { select: { id: true, code: true } } },
  refs: { replacedById: "normativeDocument" },
  toData: (b, _req, old) => {
    if (old && b.replacedById === old.id) throw invalid("Hujjat o‘zini o‘zi almashtira olmaydi");
    if (b.status === "REPLACED" && !(b.replacedById ?? old?.replacedById)) throw invalid("Qaysi hujjat bilan almashtirilganini tanlang");
    return b;
  },
}));

// ----------------------------------------------------- uncertainty budgets
const sourceSchema = z.object({
  name: name("Manba nomini kiriting"),
  distribution: z.enum(["normal", "rectangular", "triangular", "u_shaped", "standard"]),
  value: z.string(),
  divisor: z.string().default(""),
  sensitivity: z.string().default(""),
});
router.post("/uncertainty-budgets/:id/approve", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const { count } = await prisma.uncertaintyBudget.updateMany({
    where: { id: String(req.params.id), laboratoryId: labOf(req) },
    data: { approvedAt: new Date(), approvedById: req.user!.sub },
  });
  if (!count) throw notFound("Byudjet");
  await logAudit({ userId: req.user!.sub, action: "APPROVE", entityType: "UncertaintyBudget", entityId: String(req.params.id) });
  res.json({ ok: true });
}));
router.use("/uncertainty-budgets", crudRouter({
  model: "uncertaintyBudget",
  entity: "UncertaintyBudget",
  label: "Noaniqlik byudjeti",
  orderBy: { updatedAt: "desc" },
  search: ["name"],
  filters: ["methodTemplateId"],
  create: "write",
  update: "write",
  schema: z.object({ methodTemplateId: name("Metodni tanlang"), name: name("Byudjet nomini kiriting"), sources: z.array(sourceSchema).min(1, "Kamida bitta manba kiriting").max(100) }),
  include: { methodTemplate: { select: { id: true, name: true, resultSymbol: true, resultUnit: true } } },
  refs: { methodTemplateId: "formulaTemplate" },
  toData: ({ sources, ...b }, _req, old) => {
    if (sources) {
      try {
        calcBudget(sources);
      } catch (err: any) {
        throw invalid(err.message);
      }
    }
    return {
      ...b,
      ...(sources ? { sourcesJson: JSON.stringify(sources) } : {}),
      // A change after approval starts a new version that must be approved again.
      ...(old?.approvedAt ? { version: old.version + 1, approvedAt: null, approvedById: null } : {}),
    };
  },
  serialize: ({ sourcesJson, ...b }) => {
    const sources = parseJson<any[]>(sourcesJson, []);
    return { ...b, sources, result: sources.length ? calcBudget(sources) : null };
  },
}));

// --------------------------------------------------- scope of accreditation
const scopeSchema = z.object({
  productGroup: text,
  indicatorName: name("Ko‘rsatkich nomini kiriting"),
  normDocText: text,
  methodDocText: text,
  methodTemplateId: refId,
  equipmentIds: z.array(z.string()).max(100).optional(),
  notes: text,
});
router.post("/scope-items/import", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "admin");
  const rows = z
    .array(scopeSchema.pick({ productGroup: true, indicatorName: true, normDocText: true, methodDocText: true, notes: true }))
    .min(1, "Faylda qator topilmadi")
    .max(5000)
    .parse(req.body?.rows);
  const laboratoryId = labOf(req);
  const key = (r: { productGroup: string; indicatorName: string; methodDocText: string }) =>
    [r.productGroup, r.indicatorName, r.methodDocText].join("\u0000").toLowerCase();
  const known = new Set((await prisma.scopeItem.findMany({ where: { laboratoryId } })).map(key));
  const fresh = rows.filter((r) => !known.has(key(r)) && known.add(key(r)));
  await prisma.scopeItem.createMany({ data: fresh.map((r) => ({ ...r, laboratoryId })) });
  await logAudit({ userId: req.user!.sub, action: "IMPORT", entityType: "ScopeItem", entityId: laboratoryId, details: { added: fresh.length, skipped: rows.length - fresh.length } });
  res.json({ ok: true, data: { added: fresh.length, skipped: rows.length - fresh.length } });
}));
router.use("/scope-items", crudRouter({
  model: "scopeItem",
  entity: "ScopeItem",
  label: "Doira bandi",
  orderBy: [{ productGroup: "asc" }, { indicatorName: "asc" }],
  search: ["productGroup", "indicatorName", "normDocText", "methodDocText"],
  schema: scopeSchema,
  include: {
    methodTemplate: { select: { id: true, name: true, verificationStatus: true, lastVerifiedAt: true } },
    equipment: { include: { equipment: { select: { id: true, code: true, name: true, status: true, validUntil: true, nextVerificationDue: true } } } },
  },
  refs: { methodTemplateId: "formulaTemplate" },
  toData: async ({ equipmentIds, ...b }, req, old) => {
    if (!equipmentIds) return b;
    const ids = [...new Set<string>(equipmentIds)];
    if ((await prisma.equipmentCatalog.count({ where: { id: { in: ids }, laboratoryId: labOf(req) } })) !== ids.length) throw notFound("Uskuna");
    return { ...b, equipment: { ...(old ? { deleteMany: {} } : {}), create: ids.map((equipmentId) => ({ equipmentId })) } };
  },
  serialize: async (r, req) => {
    const { reminderDays } = await settingsOf(req);
    return {
      ...r,
      equipment: r.equipment.map(({ equipment: e }: any) => ({
        id: e.id, code: e.code, name: e.name,
        status: ["BLOCKED", "RETIRED"].includes(e.status) ? e.status : dueState([e.validUntil, e.nextVerificationDue], reminderDays),
      })),
    };
  },
}));

// --------------------------------------------------------- quality control
const METHODS = ["NAZORAT_KARTASI", "TAKRORIY_SINOV", "QIYOSIY_SINOV", "PT", "QAYTA_SINASH"] as const;
router.post("/qc-plan/:id/activities", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const b = z.object({
    date: requiredDate,
    result: text,
    conclusion: z.enum(["QONIQARLI", "SHUBHALI", "QONIQARSIZ"], { message: "Xulosani tanlang" }),
    controlSeriesId: refId,
    proficiencyTestId: refId,
  }).parse(req.body);
  const laboratoryId = labOf(req);
  const plan = await prisma.qcPlanItem.findFirst({ where: { id: String(req.params.id), laboratoryId } });
  if (!plan) throw notFound("Reja bandi");
  if (b.controlSeriesId && !(await prisma.controlSeries.findFirst({ where: { id: b.controlSeriesId, laboratoryId } }))) throw notFound("Nazorat kartasi");
  if (b.proficiencyTestId && !(await prisma.proficiencyTest.findFirst({ where: { id: b.proficiencyTestId, laboratoryId } }))) throw notFound("Malaka sinovi");
  const activity = await prisma.qcActivity.create({ data: { ...b, planItemId: plan.id, performedById: req.user!.sub } });
  const latest = await prisma.qcActivity.findFirstOrThrow({ where: { planItemId: plan.id }, orderBy: { date: "desc" } });
  await prisma.qcPlanItem.update({ where: { id: plan.id }, data: { nextDueAt: addDays(latest.date, plan.intervalDays) } });
  if (b.conclusion !== "QONIQARLI") {
    await notify(laboratoryId, { type: "QC", title: `Nazorat natijasi ${b.conclusion.toLowerCase()}: ${plan.subject}`, body: b.result, link: "/qc-plan" });
  }
  await logAudit({ userId: req.user!.sub, action: "CREATE", entityType: "QcActivity", entityId: activity.id, details: { plan: plan.subject, conclusion: b.conclusion } });
  res.status(201).json({ ok: true, data: activity });
}));
router.use("/qc-plan", crudRouter({
  model: "qcPlanItem",
  entity: "QcPlanItem",
  label: "Reja bandi",
  orderBy: [{ isActive: "desc" }, { nextDueAt: "asc" }],
  search: ["subject"],
  schema: z.object({
    subject: name("Nima nazorat qilinishini yozing"),
    method: z.enum(METHODS),
    intervalDays: z.number().int().min(1, "Davriylik kamida 1 kun").max(3650).default(90),
    responsibleId: refId,
    nextDueAt: dateField,
    isActive: z.boolean().default(true),
    notes: text,
  }),
  include: { activities: { orderBy: { date: "desc" }, take: 20 } },
  toData: async (b, req, old) => {
    await assertUser(req, b.responsibleId);
    return old || b.nextDueAt ? b : { ...b, nextDueAt: addDays(new Date().toISOString().slice(0, 10), b.intervalDays) };
  },
}));

// ---------------------------------------------------------- environment log
export function outOfRange(
  v: { temperature?: number | null; humidity?: number | null },
  l: { tempMin: number | null; tempMax: number | null; humidityMin: number | null; humidityMax: number | null }
): boolean {
  const out = (x: number | null | undefined, lo: number | null, hi: number | null) =>
    x != null && ((lo !== null && x < lo) || (hi !== null && x > hi));
  return out(v.temperature, l.tempMin, l.tempMax) || out(v.humidity, l.humidityMin, l.humidityMax);
}
router.use("/environment-logs", crudRouter({
  model: "environmentLog",
  entity: "EnvironmentLog",
  label: "Muhit yozuvi",
  orderBy: { measuredAt: "desc" },
  filters: ["locationId"],
  create: "write",
  schema: z.object({
    locationId: name("Xonani tanlang"),
    measuredAt: z.string({ required_error: "Vaqtni kiriting" }).transform((v) => new Date(v)).refine((d) => Number.isFinite(d.getTime()), "Vaqtni kiriting"),
    temperature: z.number().min(-100).max(200).nullable().optional(),
    humidity: z.number().min(0, "Namlik 0–100 % oralig‘ida bo‘lsin").max(100, "Namlik 0–100 % oralig‘ida bo‘lsin").nullable().optional(),
    notes: text,
  }),
  include: { location: true },
  refs: { locationId: "location" },
  toData: async (b, req, old) => {
    const v = { ...old, ...b };
    if (v.temperature == null && v.humidity == null) throw invalid("Harorat yoki namlikni kiriting");
    const location = await prisma.location.findFirstOrThrow({ where: { id: v.locationId, laboratoryId: labOf(req) } });
    return { ...b, outOfRange: outOfRange(v, location), ...(old ? {} : { createdById: req.user!.sub }) };
  },
  after: async (row, _req, before) => {
    if (before || !row.outOfRange) return;
    const values = [row.temperature != null && `${row.temperature} °C`, row.humidity != null && `${row.humidity} %`].filter(Boolean).join(", ");
    await notify(row.laboratoryId, { type: "ENVIRONMENT", title: `Muhit chegaradan chiqdi: ${row.location.name}`, body: values.replace(/\./g, ","), link: "/environment" });
  },
}));

// ----------------------------------------------------------- authorizations
router.use("/authorizations", crudRouter({
  model: "authorization",
  entity: "Authorization",
  label: "Vakolat",
  orderBy: { grantedAt: "desc" },
  filters: ["userId", "kind", "refId"],
  schema: z.object({
    userId: name("Xodimni tanlang"),
    kind: z.enum(["METHOD", "EQUIPMENT"]),
    refId: name("Metod yoki uskunani tanlang"),
    grantedAt: dateField,
    validUntil: dateField,
    notes: text,
  }),
  include: { user: person },
  refs: { userId: "user" },
  toData: async (b, req, old) => {
    const kind = b.kind ?? old?.kind;
    const id = b.refId ?? old?.refId;
    const laboratoryId = labOf(req);
    const target = kind === "METHOD"
      ? await prisma.formulaTemplate.findFirst({ where: { id, OR: [{ laboratoryId }, { laboratoryId: null }] } })
      : await prisma.equipmentCatalog.findFirst({ where: { id, laboratoryId } });
    if (!target) throw notFound(kind === "METHOD" ? "Metod" : "Uskuna");
    const { grantedAt, ...rest } = b;
    return { ...rest, ...(grantedAt ? { grantedAt } : {}), grantedById: req.user!.sub };
  },
  serialize: async (r) => {
    const target: any = r.kind === "METHOD"
      ? await prisma.formulaTemplate.findUnique({ where: { id: r.refId }, select: { name: true } })
      : await prisma.equipmentCatalog.findUnique({ where: { id: r.refId }, select: { name: true } });
    return { ...r, refName: target?.name ?? "O‘chirilgan", expired: dueState([r.validUntil], [0]) === "EXPIRED" };
  },
}));

// ------------------------------------------------------------ notifications
router.get("/notifications", requireAuth, route<AuthRequest>(async (req, res) => {
  const where = { userId: req.user!.sub };
  const [data, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
  ]);
  res.json({ ok: true, data: { items: data, unread } });
}));
router.post("/notifications/read", requireAuth, route<AuthRequest>(async (req, res) => {
  const { id } = z.object({ id: z.string().optional() }).parse(req.body ?? {});
  await prisma.notification.updateMany({ where: { userId: req.user!.sub, readAt: null, id }, data: { readAt: new Date() } });
  res.json({ ok: true });
}));

// ----------------------------------------------------------------- settings
const form = z.object({ formCode: text, version: text, date: text });
const settingSchemas = {
  confirmationTypes: z
    .array(z.object({
      code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,40}$/, "Qisqa kod lotin harflari, raqam va _ dan iborat bo‘lsin"),
      name: name("Tasdiqlash turi nomini kiriting"),
      intervalDays: z.number().int().min(1, "Davriylik kamida 1 kun").max(7300),
      requiresCertificate: z.boolean(),
    }))
    .min(1, "Kamida bitta tasdiqlash turi qolishi kerak")
    .refine((t) => new Set(t.map((x) => x.code)).size === t.length, "Qisqa kodlar takrorlanmasin"),
  reminderDays: z.array(z.number().int().min(1).max(365)).min(1, "Kamida bitta eslatma kuni kerak").max(5),
  documentForms: z.record(form),
  methodVerificationDays: z.number().int().min(0).max(7300),
};
router.get("/settings", requireAuth, route<AuthRequest>(async (req, res) => {
  res.json({ ok: true, data: await settingsOf(req) });
}));
router.put("/settings/:key", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "admin");
  const key = String(req.params.key) as keyof typeof settingSchemas;
  if (!Object.hasOwn(settingSchemas, key)) throw notFound("Sozlama");
  const value = settingSchemas[key].parse(req.body?.value);
  const laboratoryId = labOf(req);
  if (key === "confirmationTypes") {
    const codes = (value as Array<{ code: string }>).map((t) => t.code);
    const used = await prisma.metrologicalRecord.findFirst({ where: { laboratoryId, typeCode: { notIn: codes } } });
    if (used) throw conflict(`“${used.typeCode}” turi yozuvlarda ishlatilgan, uni o‘chirib bo‘lmaydi`);
  }
  const valueJson = JSON.stringify(value);
  const before = (await getSettings(laboratoryId))[key];
  await prisma.setting.upsert({
    where: { laboratoryId_key: { laboratoryId, key } },
    create: { laboratoryId, key, valueJson },
    update: { valueJson },
  });
  await logAudit({ userId: req.user!.sub, action: "UPDATE", entityType: "Setting", entityId: key, details: { old: before, new: value } });
  res.json({ ok: true, data: await getSettings(laboratoryId) });
}));

// ----------------------------------------------------------------- calendar
router.get("/calendar", requireAuth, route<AuthRequest>(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const laboratoryId = labOf(req);
  const { confirmationTypes, reminderDays } = await getSettings(laboratoryId);
  const typeOf = new Map(confirmationTypes.map((t) => [t.code, t]));
  const [equipment, materials, plan] = await Promise.all([
    prisma.equipmentCatalog.findMany({
      where: { laboratoryId, status: { not: "RETIRED" } },
      include: { metrologicalRecords: { orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }] } },
    }),
    prisma.referenceMaterial.findMany({ where: { laboratoryId, status: { not: "DEPLETED" }, validUntil: { not: null } } }),
    prisma.qcPlanItem.findMany({ where: { laboratoryId, isActive: true, nextDueAt: { not: null } } }),
  ]);
  const end = new Date(Date.UTC(year + 1, 0, 1));
  const start = new Date(Date.UTC(year, 0, 1));
  const events: Array<{ date: string; kind: string; title: string; link: string; state: string; planned: boolean }> = [];
  /** The due date itself and, by periodicity, the later ones in the same year. */
  const add = (due: Date | null, interval: number, kind: string, title: string, link: string) => {
    if (!due) return;
    let planned = false;
    for (let d = due; d < end; d = addDays(d, interval), planned = true) {
      if (d >= start) events.push({ date: d.toISOString().slice(0, 10), kind, title, link, planned, state: planned ? "PLANNED" : dueState([d], reminderDays) });
      if (!(interval > 0)) break;
    }
  };
  for (const eq of equipment) {
    const link = `/equipment/${eq.id}`;
    const seen = new Set<string>();
    for (const r of eq.metrologicalRecords) {
      if (seen.has(r.typeCode)) continue;
      seen.add(r.typeCode);
      const type = typeOf.get(r.typeCode);
      add(r.validUntil, type?.intervalDays ?? 0, type?.name ?? r.typeCode, eq.name, link);
    }
    if (!seen.size) add(eq.validUntil, 0, "Metrologik tasdiqlash", eq.name, link);
    add(eq.nextVerificationDue, eq.verificationIntervalDays, "Verifikatsiya", eq.name, link);
  }
  for (const m of materials) add(m.validUntil, 0, "Etalon/CRM muddati", m.name, "/reference-materials");
  for (const q of plan) add(q.nextDueAt, q.intervalDays, "Natijalarni nazorat qilish", q.subject, "/qc-plan");
  events.sort((a, b) => a.date.localeCompare(b.date));
  res.json({ ok: true, data: events });
}));

export const controlRuleCodes = Object.keys(CONTROL_RULES) as [string, ...string[]];
export default router;
