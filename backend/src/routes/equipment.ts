import { Router } from "express";
import { z } from "zod";
import { crudRouter } from "../lib/crud";
import { dateField, name, parseJson, refId, text } from "../lib/fields";
import { conflict, forbidden, notFound, route } from "../lib/http";
import { prisma } from "../lib/prisma";
import { getSettings, settingsOf } from "../lib/settings";
import { type AuthRequest, labOf, requireAuth } from "../middleware/auth";
import { effectiveStatus } from "../services/confirmations";

const router = Router();

const schema = z.object({
  code: z.string().trim().nullable().optional().transform((v) => (v === undefined ? undefined : v || null)),
  /** Quantity symbol the instrument measures, e.g. F; used by the calculator. */
  param: text,
  name: name("Uskuna nomini kiriting"),
  category: z.enum(["MEASURING_INSTRUMENT", "TESTING_EQUIPMENT", "AUXILIARY"]).default("MEASURING_INSTRUMENT"),
  manufacturer: text,
  type: text,
  serialNumber: text,
  range: text,
  unit: text,
  error: z.string().trim().default("0"),
  mode: z.enum(["abs", "pct"]).default("abs"),
  resolution: text,
  locationId: refId,
  responsibleId: refId,
  commissionedAt: dateField,
  stateControl: z.boolean().default(false),
  certificateNo: text,
  calibratedAt: dateField,
  validUntil: dateField,
  verificationIntervalDays: z.number().int().min(1, "Davriylik kamida 1 kun").max(3650).default(365),
  status: z.enum(["ACTIVE", "BLOCKED", "RETIRED"]).default("ACTIVE"),
  notes: text,
  isActive: z.boolean().optional(),
});

/** Everything known about one instrument on a single page. */
router.get("/:id", requireAuth, route<AuthRequest>(async (req, res) => {
  const laboratoryId = labOf(req);
  const id = String(req.params.id);
  const item = await prisma.equipmentCatalog.findFirst({
    where: { id, laboratoryId },
    include: {
      location: { select: { id: true, name: true } },
      responsible: { select: { id: true, fullName: true } },
      metrologicalRecords: { orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }] },
      verifications: {
        orderBy: { createdAt: "desc" },
        select: { id: true, number: true, type: true, date: true, conclusion: true, status: true },
      },
      controlSeries: { include: { points: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] } } },
      protocols: {
        take: 100,
        orderBy: { protocol: { date: "desc" } },
        select: { protocol: { select: { id: true, code: true, date: true, product: true, status: true } } },
      },
      nonconformities: { orderBy: { openedAt: "desc" }, select: { id: true, number: true, description: true, openedAt: true, status: true } },
    },
  });
  if (!item) throw notFound("Uskuna");
  const { reminderDays } = await getSettings(laboratoryId);
  const related = [id, ...item.metrologicalRecords.map((r) => r.id), ...item.verifications.map((v) => v.id), ...item.nonconformities.map((n) => n.id)];
  const history = await prisma.auditLog.findMany({
    where: { laboratoryId, entityId: { in: related } },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { user: { select: { fullName: true } } },
  });
  res.json({
    ok: true,
    data: {
      ...item,
      status: effectiveStatus(item, reminderDays),
      protocols: item.protocols.map((p) => p.protocol),
      metrologicalRecords: item.metrologicalRecords.map(({ correctionDataJson, attachmentPath, ...r }) => ({
        ...r,
        correction: parseJson<unknown[]>(correctionDataJson, []),
        hasAttachment: Boolean(attachmentPath),
      })),
      history: history.map(({ detailsJson, ...h }) => ({ ...h, details: parseJson(detailsJson, {}) })),
    },
  });
}));

router.use("/", crudRouter({
  model: "equipmentCatalog",
  entity: "EquipmentCatalog",
  label: "Uskuna",
  orderBy: [{ name: "asc" }, { code: "asc" }],
  search: ["code", "name", "serialNumber", "manufacturer", "type"],
  filters: ["category", "locationId", "responsibleId"],
  schema,
  include: { location: { select: { id: true, name: true } }, responsible: { select: { id: true, fullName: true } } },
  refs: { locationId: "location", responsibleId: "user" },
  toData: (b, req, old) => {
    if (old?.status === "BLOCKED" && b.status === "ACTIVE" && !["ADMIN", "METROLOGIST"].includes(req.user!.role)) throw forbidden();
    return b;
  },
  serialize: async (r, req) => ({ ...r, status: effectiveStatus(r, (await settingsOf(req)).reminderDays) }),
  beforeRemove: async (row) => {
    const c = await prisma.equipmentCatalog.findUniqueOrThrow({
      where: { id: row.id },
      select: { _count: { select: { verifications: true, controlSeries: true, metrologicalRecords: true, protocols: true, nonconformities: true } } },
    });
    if (Object.values(c._count).some(Boolean)) {
      throw conflict("Uskuna bo‘yicha hujjatlar bor. O‘chirish o‘rniga holatini “Hisobdan chiqarilgan” qiling.");
    }
  },
}));

export default router;
