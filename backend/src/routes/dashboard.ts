import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRoles } from "../middleware/auth";

const router = Router();

router.get("/audit", requireAuth, requireRoles("ADMIN"), async (_req, res) => {
  const logs = await prisma.auditLog.findMany({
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

router.get("/dashboard", requireAuth, async (_req, res) => {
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
  ] = await Promise.all([
    prisma.protocol.findMany({
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: { id: true, code: true, date: true, product: true, status: true, lastResultJson: true },
    }),
    prisma.protocol.count({ where: { status: "REVIEW" } }),
    prisma.equipmentVerification.count({ where: { status: "REVIEW" } }),
    prisma.methodVerification.count({ where: { status: "REVIEW" } }),
    prisma.equipmentVerification.findMany({
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { equipment: { select: { name: true } } },
    }),
    prisma.methodVerification.findMany({
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, number: true, date: true, methodStandard: true, conclusion: true, status: true },
    }),
    prisma.equipmentCatalog.findMany({
      where: {
        nextVerificationDue: { lte: in30Days },
        status: { not: "RETIRED" },
      },
      orderBy: { nextVerificationDue: "asc" },
      take: 10,
    }),
    prisma.equipmentCatalog.findMany({
      where: { status: "BLOCKED" },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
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
      },
      recentProtocols,
      recentEqVer,
      recentMeVer,
      expiringEquipment,
      blockedEquipment,
    },
  });
});

export default router;
