import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest, labOf, logAudit, requireAuth, requireRoles } from "../middleware/auth";

const router = Router();

const laboratorySchema = z.object({
  name: z.string().trim().min(3),
  legalName: z.string().trim(),
  accreditationNo: z.string().trim(),
  accreditationBody: z.string().trim(),
  accreditedUntil: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2}.*)?$/)
    .nullable()
    .transform((v) => (v ? new Date(v.slice(0, 10)) : null)),
  address: z.string().trim(),
  phone: z.string().trim(),
  email: z.string().trim().email().or(z.literal("")),
  headName: z.string().trim(),
  scope: z.string().trim(),
  calcMode: z.enum(["legacy", "gum"]),
  coverageMethod: z.enum(["student_t", "table_g1"]),
  coverageDistribution: z.enum(["normal", "rectangular"]),
  coverageProbability: z.number().min(50).max(100),
});

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const lab = await prisma.laboratory.findUnique({
    where: { id: labOf(req) },
    include: {
      _count: {
        select: {
          users: true,
          equipment: true,
          protocols: true,
          equipmentVerifications: true,
          methodVerifications: true,
          proficiencyTests: true,
        },
      },
    },
  });
  res.json({ ok: true, data: lab });
});

router.put("/", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  try {
    const data = laboratorySchema.partial().parse(req.body);
    const lab = await prisma.laboratory.update({ where: { id: labOf(req) }, data });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "Laboratory",
      entityId: lab.id,
      details: { fields: Object.keys(data) },
    });
    res.json({ ok: true, data: lab });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Saqlashda xato" });
  }
});

export default router;
