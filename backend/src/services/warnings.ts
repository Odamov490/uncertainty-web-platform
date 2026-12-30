import type { EquipmentStatus } from "@prisma/client";
import { dueState } from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { getSettings } from "../lib/settings";
import { effectiveStatus } from "./confirmations";

export interface Warning {
  code: "EQUIPMENT_BLOCKED" | "EQUIPMENT_EXPIRED" | "EQUIPMENT_RETIRED" | "METHOD_NOT_VERIFIED" | "DOCUMENT_CANCELLED" | "NOT_AUTHORIZED" | "ENVIRONMENT";
  message: string;
  link?: string;
}

const EQUIPMENT_TEXT: Partial<Record<EquipmentStatus, [Warning["code"], string]>> = {
  BLOCKED: ["EQUIPMENT_BLOCKED", "uskuna bloklangan"],
  EXPIRED: ["EQUIPMENT_EXPIRED", "uskunaning muddati o‘tgan"],
  RETIRED: ["EQUIPMENT_RETIRED", "uskuna hisobdan chiqarilgan"],
};

/** Is the person allowed to use every listed method and instrument on that day? */
async function authorizationWarnings(laboratoryId: string, userId: string | null, refs: Array<{ kind: "METHOD" | "EQUIPMENT"; id: string; name: string }>, on: Date): Promise<Warning[]> {
  if (!userId || !refs.length) return [];
  const [user, granted] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } }),
    prisma.authorization.findMany({ where: { laboratoryId, userId, refId: { in: refs.map((r) => r.id) } } }),
  ]);
  return refs
    .filter((r) => !granted.some((g) => g.refId === r.id && dueState([g.validUntil], [0], on) !== "EXPIRED"))
    .map((r) => ({
      code: "NOT_AUTHORIZED" as const,
      message: `${user?.fullName ?? "Ijrochi"} uchun ${r.kind === "METHOD" ? "metod" : "uskuna"} bo‘yicha vakolat yo‘q: ${r.name}`,
      link: "/authorizations",
    }));
}

async function equipmentWarnings(laboratoryId: string, items: Array<{ id: string; name: string; status: EquipmentStatus; validUntil: Date | null; nextVerificationDue: Date | null }>): Promise<Warning[]> {
  const { reminderDays } = await getSettings(laboratoryId);
  return items.flatMap((eq) => {
    const t = EQUIPMENT_TEXT[effectiveStatus(eq, reminderDays)];
    return t ? [{ code: t[0], message: `${eq.name}: ${t[1]}`, link: `/equipment/${eq.id}` }] : [];
  });
}

/** Nothing here stops the work; blocked equipment additionally needs a written reason on approval. */
export async function protocolWarnings(protocolId: string): Promise<{ warnings: Warning[]; environment: Array<{ location: string; measuredAt: Date; temperature: number | null; humidity: number | null; outOfRange: boolean }> }> {
  const p = await prisma.protocol.findUniqueOrThrow({
    where: { id: protocolId },
    include: { usedEquipment: { include: { equipment: { include: { location: true } } } }, normDocument: true, methodDocument: true },
  });
  const equipment = p.usedEquipment.map((u) => u.equipment);
  const template = p.templateId
    ? await prisma.formulaTemplate.findFirst({ where: { id: p.templateId, OR: [{ laboratoryId: p.laboratoryId }, { laboratoryId: null }] } })
    : null;
  const warnings = await equipmentWarnings(p.laboratoryId, equipment);

  if (template && template.verificationStatus !== "VERIFIED") {
    warnings.push({ code: "METHOD_NOT_VERIFIED", message: `Metod verifikatsiyadan o‘tmagan: ${template.name}`, link: "/verification/method" });
  }
  const typed = [p.normStd, p.methodStd].map((s) => s.trim()).filter(Boolean);
  const cancelled = await prisma.normativeDocument.findMany({
    where: {
      laboratoryId: p.laboratoryId,
      status: { not: "ACTIVE" },
      OR: [{ id: { in: [p.normDocumentId, p.methodDocumentId].filter((x): x is string => Boolean(x)) } }, { code: { in: typed } }],
    },
    include: { replacedBy: { select: { code: true } } },
  });
  for (const d of cancelled) {
    warnings.push({
      code: "DOCUMENT_CANCELLED",
      message: d.replacedBy ? `${d.code} o‘rniga ${d.replacedBy.code} amal qiladi` : `${d.code} bekor qilingan`,
      link: "/normative-documents",
    });
  }
  const on = Number.isFinite(Date.parse(p.date)) ? new Date(p.date) : p.createdAt;
  warnings.push(...await authorizationWarnings(p.laboratoryId, p.createdById, [
    ...(template ? [{ kind: "METHOD" as const, id: template.id, name: template.name }] : []),
    ...equipment.map((e) => ({ kind: "EQUIPMENT" as const, id: e.id, name: e.name })),
  ], on));

  const locations = new Map(equipment.flatMap((e) => (e.location ? [[e.location.id, e.location.name] as const] : [])));
  const environment = [];
  for (const [locationId, location] of locations) {
    const log = await prisma.environmentLog.findFirst({
      where: { locationId, measuredAt: { gte: on, lt: new Date(on.getTime() + 86400000) } },
      orderBy: [{ outOfRange: "desc" }, { measuredAt: "desc" }],
    });
    if (!log) continue;
    environment.push({ location, measuredAt: log.measuredAt, temperature: log.temperature, humidity: log.humidity, outOfRange: log.outOfRange });
    if (log.outOfRange) warnings.push({ code: "ENVIRONMENT", message: `${location}: shu kuni harorat yoki namlik chegaradan chiqqan`, link: "/environment" });
  }
  return { warnings, environment };
}

export async function verificationWarnings(v: { laboratoryId: string; performedById: string | null; date: string }, ref: { kind: "METHOD" | "EQUIPMENT"; id: string; name: string } | null) {
  return ref ? authorizationWarnings(v.laboratoryId, v.performedById, [ref], new Date(v.date)) : [];
}
