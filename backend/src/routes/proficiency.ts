import { Router } from "express";
import { z } from "zod";
import { evaluateProficiency } from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { nextNumber } from "../lib/numbering";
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
    res.status(201).json({ ok: true, data: serialize(created) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.issues?.[0]?.message || err?.message || "Saqlashda xato" });
  }
});

router.patch("/:id", requireAuth, requireWrite, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const { correctiveAction } = z.object({ correctiveAction: z.string().trim() }).parse(req.body);
    const existing = await prisma.proficiencyTest.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!existing) return res.status(404).json({ ok: false, error: "Yozuv topilmadi" });
    const updated = await prisma.proficiencyTest.update({ where: { id }, data: { correctiveAction } });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "ProficiencyTest",
      entityId: id,
      details: { correctiveAction },
    });
    res.json({ ok: true, data: serialize(updated) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yangilashda xato" });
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
