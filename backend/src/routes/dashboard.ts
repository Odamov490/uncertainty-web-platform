import { Router } from "express";
import { addDays } from "../../../shared/src/index";
import { paging, requireLevel } from "../lib/crud";
import { parseJson } from "../lib/fields";
import { route } from "../lib/http";
import { prisma } from "../lib/prisma";
import { settingsOf } from "../lib/settings";
import { type AuthRequest, labOf, requireAuth } from "../middleware/auth";
import { effectiveStatus } from "../services/confirmations";

const router = Router();

router.get("/audit", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "admin");
  const where: any = { laboratoryId: labOf(req) };
  for (const f of ["entityType", "action", "userId"]) if (typeof req.query[f] === "string" && req.query[f]) where[f] = req.query[f];
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where, orderBy: { createdAt: "desc" }, ...paging(req),
      include: { user: { select: { id: true, fullName: true, email: true, role: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);
  res.json({
    ok: true, total,
    data: logs.map((l) => ({
      id: l.id, action: l.action, entityType: l.entityType, entityId: l.entityId,
      details: parseJson(l.detailsJson, {}), createdAt: l.createdAt, user: l.user,
    })),
  });
}));

router.get("/dashboard", requireAuth, route<AuthRequest>(async (req, res) => {
  const laboratoryId = labOf(req);
  const { reminderDays } = await settingsOf(req);
  const today = new Date(new Date().toISOString().slice(0, 10));
  const horizon = addDays(today, Math.max(...reminderDays));
  const monthAgo = addDays(today, -30).toISOString().slice(0, 10);
  const review = { laboratoryId, status: "REVIEW" as const };
  const brief = { select: { id: true, code: true, name: true, status: true, validUntil: true, nextVerificationDue: true } };

  const [
    protocols, eqVer, meVer, equipment, materials, points, cases, qc, scope, recent,
    totalProtocols, monthProtocols,
  ] = await Promise.all([
    prisma.protocol.findMany({ where: review, orderBy: { updatedAt: "asc" }, take: 20, select: { id: true, code: true, date: true, product: true } }),
    prisma.equipmentVerification.findMany({ where: review, orderBy: { updatedAt: "asc" }, take: 20, select: { id: true, number: true, date: true, equipment: { select: { name: true } } } }),
    prisma.methodVerification.findMany({ where: review, orderBy: { updatedAt: "asc" }, take: 20, select: { id: true, number: true, date: true, methodStandard: true, methodTemplate: { select: { name: true } } } }),
    prisma.equipmentCatalog.findMany({ where: { laboratoryId, status: { not: "RETIRED" } }, ...brief }),
    prisma.referenceMaterial.findMany({ where: { laboratoryId, status: { not: "DEPLETED" }, validUntil: { lte: horizon } }, orderBy: { validUntil: "asc" }, select: { id: true, name: true, validUntil: true } }),
    prisma.controlPoint.findMany({ where: { series: { laboratoryId }, violation: { not: "" }, date: { gte: monthAgo } }, orderBy: { date: "desc" }, take: 10, select: { id: true, date: true, value: true, violation: true, series: { select: { id: true, name: true, unit: true } } } }),
    prisma.nonconformityCase.findMany({ where: { laboratoryId, status: { not: "CLOSED" } }, orderBy: { openedAt: "asc" }, select: { id: true, number: true, description: true, openedAt: true, status: true } }),
    prisma.qcPlanItem.findMany({ where: { laboratoryId, isActive: true, nextDueAt: { lte: horizon } }, orderBy: { nextDueAt: "asc" }, select: { id: true, subject: true, nextDueAt: true } }),
    prisma.scopeItem.findMany({ where: { laboratoryId }, select: { methodTemplate: { select: { verificationStatus: true } } } }),
    prisma.protocol.findMany({ where: { laboratoryId }, orderBy: { updatedAt: "desc" }, take: 6, select: { id: true, code: true, date: true, product: true, status: true, resultSymbol: true, resultUnit: true, lastResultJson: true } }),
    prisma.protocol.count({ where: { laboratoryId } }),
    prisma.protocol.count({ where: { laboratoryId, date: { gte: today.toISOString().slice(0, 8) + "01" } } }),
  ]);

  const withStatus = equipment.map((e) => ({ ...e, status: effectiveStatus(e, reminderDays) }));
  const nearest = (e: (typeof equipment)[number]) => Math.min(...[e.validUntil, e.nextVerificationDue].filter((d): d is Date => Boolean(d)).map(Number));
  const byStatus = (s: string) => withStatus.filter((e) => e.status === s);
  const verified = scope.filter((s) => s.methodTemplate?.verificationStatus === "VERIFIED").length;
  res.json({
    ok: true,
    data: {
      review: [
        ...protocols.map((p) => ({ id: p.id, number: p.code, date: p.date, title: p.product || "Bayonnoma", link: `/protocols/${p.id}` })),
        ...eqVer.map((v) => ({ id: v.id, number: v.number, date: v.date, title: v.equipment.name, link: `/verification/equipment/${v.id}` })),
        ...meVer.map((v) => ({ id: v.id, number: v.number, date: v.date, title: v.methodTemplate?.name || v.methodStandard || "Metod verifikatsiyasi", link: `/verification/method/${v.id}` })),
      ],
      dueEquipment: [...byStatus("EXPIRED"), ...byStatus("DUE_SOON")]
        .sort((a, b) => nearest(a) - nearest(b))
        .map((e) => ({ id: e.id, name: e.name, code: e.code, status: e.status, due: new Date(nearest(e)) })),
      dueMaterials: materials,
      controlAlerts: points,
      openCases: cases,
      dueQc: qc,
      blocked: byStatus("BLOCKED"),
      equipmentByStatus: Object.fromEntries(["ACTIVE", "DUE_SOON", "EXPIRED", "BLOCKED"].map((s) => [s, byStatus(s).length])),
      scope: { total: scope.length, verified, pct: scope.length ? (verified / scope.length) * 100 : null },
      recent: recent.map(({ lastResultJson, ...p }) => {
        const r = parseJson<any>(lastResultJson, null);
        return { ...p, result: r ? { y: r.y, U: r.U, decimals: r.decimals, decision: r.decision?.status } : null };
      }),
      totals: { protocols: totalProtocols, protocolsThisMonth: monthProtocols, equipment: equipment.length },
    },
  });
}));

export default router;
