import { Router } from "express";
import { z } from "zod";
import { paging, requireLevel } from "../lib/crud";
import { dateField, name, refId, text } from "../lib/fields";
import { conflict, invalid, notFound, route } from "../lib/http";
import { prisma } from "../lib/prisma";
import { type AuthRequest, labOf, logAudit, requireAuth } from "../middleware/auth";
import { collectImpacts, openCase } from "../services/nonconformity";

const router = Router();
const equipment = { select: { id: true, code: true, name: true, serialNumber: true, status: true } };

async function findCase(req: AuthRequest) {
  const row = await prisma.nonconformityCase.findFirst({
    where: { id: String(req.params.id), laboratoryId: labOf(req) },
    include: { equipment, impacts: { orderBy: [{ targetDate: "desc" }, { targetNumber: "asc" }] } },
  });
  if (!row) throw notFound("Nomuvofiqlik");
  return row;
}

async function present(row: Awaited<ReturnType<typeof findCase>>) {
  const users = await prisma.user.findMany({
    where: { id: { in: [row.openedById, row.closedById].filter((x): x is string => Boolean(x)) } },
    select: { id: true, fullName: true },
  });
  const who = (id: string | null) => users.find((u) => u.id === id)?.fullName ?? null;
  return { ...row, openedBy: who(row.openedById), closedBy: who(row.closedById) };
}

router.get("/", requireAuth, route<AuthRequest>(async (req, res) => {
  const where: any = { laboratoryId: labOf(req) };
  if (["OPEN", "ASSESSING", "CLOSED"].includes(String(req.query.status))) where.status = req.query.status;
  if (typeof req.query.equipmentId === "string") where.equipmentId = req.query.equipmentId;
  const rows = await prisma.nonconformityCase.findMany({
    where, ...paging(req),
    orderBy: { openedAt: "desc" },
    include: { equipment, impacts: { select: { decision: true } } },
  });
  res.json({
    ok: true,
    data: rows.map(({ impacts, ...r }) => ({ ...r, impactCount: impacts.length, undecided: impacts.filter((i) => !i.decision).length })),
  });
}));

router.get("/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  res.json({ ok: true, data: await present(await findCase(req)) });
}));

router.post("/", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "write");
  const b = z.object({
    source: z.enum(["EQUIPMENT", "REFERENCE_MATERIAL", "ENVIRONMENT", "QC", "PT"]),
    sourceId: refId,
    equipmentId: refId,
    description: name("Nima yuz berganini yozing"),
    lastGoodAt: dateField,
  }).parse(req.body);
  const laboratoryId = labOf(req);
  if (b.source === "EQUIPMENT" && !b.equipmentId) throw invalid("Uskunani tanlang");
  if (b.source === "REFERENCE_MATERIAL" && !b.sourceId) throw invalid("Etalon yoki standart namunani tanlang");
  if (b.equipmentId && !(await prisma.equipmentCatalog.findFirst({ where: { id: b.equipmentId, laboratoryId } }))) throw notFound("Uskuna");
  if (b.source === "REFERENCE_MATERIAL" && !(await prisma.referenceMaterial.findFirst({ where: { id: b.sourceId!, laboratoryId } }))) {
    throw notFound("Etalon yoki standart namuna");
  }
  const created = await openCase({ ...b, lastGoodAt: b.lastGoodAt ?? undefined, laboratoryId, userId: req.user!.sub });
  res.status(201).json({ ok: true, data: created });
}));

router.put("/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const row = await findCase(req);
  if (row.status === "CLOSED") throw conflict("Yopilgan nomuvofiqlik o‘zgartirilmaydi");
  const b = z.object({ conclusion: text.optional(), description: z.string().trim().min(1).optional(), lastGoodAt: dateField }).parse(req.body);
  const moved = b.lastGoodAt !== undefined && Number(b.lastGoodAt) !== Number(row.lastGoodAt);
  await prisma.$transaction(async (tx) => {
    await tx.nonconformityCase.update({ where: { id: row.id }, data: { ...b, status: "ASSESSING" } });
    if (moved) {
      // Decisions already made are kept; only untouched rows are collected again.
      await tx.impactItem.deleteMany({ where: { caseId: row.id, decision: null, comment: "" } });
      await collectImpacts(row.id, tx);
    }
  });
  await logAudit({ userId: req.user!.sub, action: "UPDATE", entityType: "NonconformityCase", entityId: row.id, details: b });
  res.json({ ok: true, data: await present(await findCase(req)) });
}));

const decisionSchema = z.object({
  decision: z.enum(["TASIR_YOQ", "QAYTA_SINOV", "HISOBOTNI_TUZATISH", "MIJOZGA_XABAR"]).nullable().optional(),
  comment: z.string().trim().max(4000).optional(),
  completedAt: dateField,
});
router.patch("/:id/impacts", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const row = await findCase(req);
  if (row.status === "CLOSED") throw conflict("Yopilgan nomuvofiqlik o‘zgartirilmaydi");
  const { ids, ...b } = decisionSchema.extend({ ids: z.array(z.string()).min(1, "Qatorni tanlang") }).parse(req.body);
  await prisma.impactItem.updateMany({ where: { caseId: row.id, id: { in: ids } }, data: { ...b, responsibleId: req.user!.sub } });
  if (row.status === "OPEN") await prisma.nonconformityCase.update({ where: { id: row.id }, data: { status: "ASSESSING" } });
  await logAudit({
    userId: req.user!.sub, action: "DECISION", entityType: "NonconformityCase", entityId: row.id,
    details: { ...b, documents: row.impacts.filter((i) => ids.includes(i.id)).map((i) => i.targetNumber) },
  });
  res.json({ ok: true, data: await present(await findCase(req)) });
}));

router.post("/:id/close", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const row = await findCase(req);
  if (row.status === "CLOSED") throw conflict("Nomuvofiqlik allaqachon yopilgan");
  const undecided = row.impacts.filter((i) => !i.decision).length;
  if (undecided) throw conflict(`${undecided} ta hujjat bo‘yicha qaror qabul qilinmagan`);
  const unfinished = row.impacts.filter((i) => i.decision !== "TASIR_YOQ" && !i.completedAt).length;
  if (unfinished) throw conflict(`${unfinished} ta hujjat bo‘yicha harakat bajarilgan sana kiritilmagan`);
  const conclusion = z.string().trim().min(3, "Yakuniy xulosani yozing").parse(req.body?.conclusion ?? row.conclusion);
  await prisma.nonconformityCase.update({
    where: { id: row.id },
    data: { status: "CLOSED", conclusion, closedAt: new Date(), closedById: req.user!.sub },
  });
  await logAudit({ userId: req.user!.sub, action: "CLOSE", entityType: "NonconformityCase", entityId: row.id, details: { number: row.number } });
  res.json({ ok: true, data: await present(await findCase(req)) });
}));

export default router;
