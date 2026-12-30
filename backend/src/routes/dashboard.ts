import { Router } from "express";
import { prisma } from "../lib/prisma";
import { AuthRequest, labOf, requireAuth, requireRoles } from "../middleware/auth";

const router = Router();

router.get("/audit", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  const logs = await prisma.auditLog.findMany({
    where: { laboratoryId: labOf(req) },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      user: { select: { id: true, fullName: true, email: true, role: true } },
    },
  });
  res.json({
    ok: true,
    data: logs.map((l) => {
      let details = {};
      try {
        details = JSON.parse(l.detailsJson || "{}");
      } catch {
        details = {};
      }
      return {
        id: l.id,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        details,
        createdAt: l.createdAt,
        user: l.user,
      };
    }),
  });
});

router.get("/dashboard", requireAuth, async (req: AuthRequest, res) => {
  const laboratoryId = labOf(req);
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [
    recentProtocols,
    pendingProtocols,
    pendingEqVer,
    pendingMeVer,
    recentEqVer,
    recentMeVer,
    expiringEquipment,
    blockedEquipment,
    totalProtocols,
    totalEquipment,
    recentProficiency,
  ] = await Promise.all([
    prisma.protocol.findMany({
      where: { laboratoryId },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: { id: true, code: true, date: true, product: true, status: true, lastResultJson: true },
    }),
    prisma.protocol.count({ where: { laboratoryId, status: "REVIEW" } }),
    prisma.equipmentVerification.count({ where: { laboratoryId, status: "REVIEW" } }),
    prisma.methodVerification.count({ where: { laboratoryId, status: "REVIEW" } }),
    prisma.equipmentVerification.findMany({
      where: { laboratoryId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { equipment: { select: { name: true } } },
    }),
    prisma.methodVerification.findMany({
      where: { laboratoryId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, number: true, date: true, methodStandard: true, conclusion: true, status: true },
    }),
    prisma.equipmentCatalog.findMany({
      where: {
        laboratoryId,
        OR: [{ nextVerificationDue: { lte: in30Days } }, { validUntil: { lte: in30Days } }],
        status: { notIn: ["RETIRED", "BLOCKED"] },
      },
      orderBy: { nextVerificationDue: "asc" },
    }),
    prisma.equipmentCatalog.findMany({
      where: { laboratoryId, status: "BLOCKED" },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.protocol.count({ where: { laboratoryId } }),
    prisma.equipmentCatalog.count({ where: { laboratoryId, status: { not: "RETIRED" } } }),
    prisma.proficiencyTest.findMany({ where: { laboratoryId }, orderBy: { date: "desc" }, take: 5 }),
  ]);

  res.json({
    ok: true,
    data: {
      counts: {
        pendingProtocols,
        pendingEqVer,
        pendingMeVer,
        expiringEquipment: expiringEquipment.length,
        blockedEquipment: blockedEquipment.length,
        totalProtocols,
        totalEquipment,
      },
      recentProtocols,
      recentEqVer,
      recentMeVer,
      recentProficiency,
      expiringEquipment,
      blockedEquipment,
    },
  });
});

export default router;
