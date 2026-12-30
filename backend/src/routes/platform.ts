import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest, logAudit, requireAuth, requirePlatformAdmin } from "../middleware/auth";

const router = Router();

router.get("/laboratories", requireAuth, requirePlatformAdmin, async (_req, res) => {
  const labs = await prisma.laboratory.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      code: true,
      name: true,
      accreditationNo: true,
      email: true,
      phone: true,
      status: true,
      createdAt: true,
      _count: { select: { users: true, protocols: true, equipment: true } },
    },
  });
  res.json({ ok: true, data: labs });
});

router.patch("/laboratories/:id", requireAuth, requirePlatformAdmin, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const { status } = z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) }).parse(req.body);
    const lab = await prisma.laboratory.update({ where: { id }, data: { status } });
    await logAudit({
      userId: req.user?.sub,
      laboratoryId: id,
      action: `LAB_${status}`,
      entityType: "Laboratory",
      entityId: id,
    });
    res.json({ ok: true, data: { id: lab.id, status: lab.status } });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yangilashda xato" });
  }
});

export default router;
