import { Router } from "express";
import { z } from "zod";
import { evaluateProficiency } from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { nextNumber } from "../lib/numbering";
import { errorHandler } from "../lib/http";
import { notify } from "../services/notify";
import { AuthRequest, labOf, logAudit, requireAuth, requireRoles, requireWrite } from "../middleware/auth";

const router = Router();

const schema = z.object({
  provider: z.string().trim().min(2, "Provayder nomini kiriting"),
  scheme: z.string().trim().default(""),
  round: z.string().trim().default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  analyte: z.string().trim().default(""),
  methodStandard: z.string().trim().default(""),
  unit: z.string().trim().default(""),
  data: z.object({
    xLab: z.string(),
    xRef: z.string(),
    uLab: z.string().default(""),
    uRef: z.string().default(""),
    sigmaPt: z.string().default(""),
  }),
  correctiveAction: z.string().trim().default(""),
});

const serialize = (x: { dataJson: string; resultJson: string }) => ({
  ...x,
  data: JSON.parse(x.dataJson),
  result: JSON.parse(x.resultJson),
});

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const items = await prisma.proficiencyTest.findMany({
    where: { laboratoryId: labOf(req) },
    orderBy: { date: "desc" },
    include: { createdBy: { select: { fullName: true } } },
  });
  res.json({ ok: true, data: items.map(serialize) });
});

router.post("/", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const { data, ...p } = schema.parse(req.body);
    const result = evaluateProficiency(data);
    const created = await prisma.proficiencyTest.create({
      data: {
        ...p,
        laboratoryId: labOf(req),
        number: await nextNumber(labOf(req), "proficiency"),
        dataJson: JSON.stringify(data),
        resultJson: JSON.stringify(result),
        conclusion: result.conclusion,
        actionStatus: result.conclusion === "QONIQARLI" ? "" : "OCHIQ",
        createdById: req.user?.sub,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "ProficiencyTest",
      entityId: created.id,
      details: { number: created.number, conclusion: created.conclusion },
    });
    if (result.conclusion !== "QONIQARLI") {
      await notify(labOf(req), { type: "PT", title: `Malaka sinovi ${result.conclusion.toLowerCase()}: ${created.number}`, body: `${p.provider}, ${p.analyte}`, link: "/proficiency" });
    }
    res.status(201).json({ ok: true, data: serialize(created) });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.patch("/:id", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const change = z
      .object({ correctiveAction: z.string().trim().max(4000).optional(), actionStatus: z.enum(["", "OCHIQ", "BAJARILMOQDA", "YOPILDI"]).optional() })
      .parse(req.body);
    const existing = await prisma.proficiencyTest.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!existing) return res.status(404).json({ ok: false, error: "Yozuv topilmadi" });
    const updated = await prisma.proficiencyTest.update({ where: { id }, data: change });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "ProficiencyTest",
      entityId: id,
      details: change,
    });
    res.json({ ok: true, data: serialize(updated) });
  } catch (err) {
    errorHandler(err, req, res, () => {});
  }
});

router.delete("/:id", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const { count } = await prisma.proficiencyTest.deleteMany({ where: { id, laboratoryId: labOf(req) } });
  if (!count) return res.status(404).json({ ok: false, error: "Yozuv topilmadi" });
  await logAudit({ userId: req.user?.sub, action: "DELETE", entityType: "ProficiencyTest", entityId: id });
  res.json({ ok: true });
});

export default router;
