import type { NonconformitySource, Prisma } from "@prisma/client";
import { nextNumber } from "../lib/numbering";
import { parseJson } from "../lib/fields";
import { prisma } from "../lib/prisma";
import { logAudit } from "../middleware/auth";
import { notify } from "./notify";

type Db = Prisma.TransactionClient;
const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Date of the last approved successful check before `before`. Results obtained
 * after it can no longer be relied on. Null: there is no earlier evidence, so
 * the whole history of the equipment is suspect.
 */
export async function lastGoodDate(equipmentId: string, before: Date, db: Db = prisma): Promise<Date | null> {
  const [record, verification] = await Promise.all([
    db.metrologicalRecord.findFirst({
      where: { equipmentId, performedAt: { lt: before }, OR: [{ conformity: "MUVOFIQ" }, { conformity: null }] },
      orderBy: { performedAt: "desc" },
    }),
    db.equipmentVerification.findFirst({
      where: { equipmentId, status: "APPROVED", conclusion: "YAROQLI", date: { lt: day(before) } },
      orderBy: { date: "desc" },
    }),
  ]);
  const dates = [record?.performedAt, verification ? new Date(verification.date) : null].filter((d): d is Date => Boolean(d));
  return dates.length ? new Date(Math.max(...dates.map(Number))) : null;
}

/** Adds documents that relied on the failed equipment or reference material since `lastGoodAt`. */
export async function collectImpacts(caseId: string, db: Db = prisma): Promise<number> {
  const c = await db.nonconformityCase.findUniqueOrThrow({ where: { id: caseId } });
  const from = c.lastGoodAt ? day(c.lastGoodAt) : "";
  const until = day(c.openedAt);
  const date = { gte: from, lte: until };
  const live = { laboratoryId: c.laboratoryId, status: { not: "CANCELLED" as const }, date };
  const items: Array<{ targetType: string; targetId: string; targetNumber: string; targetDate: string }> = [];

  if (c.equipmentId) {
    const [protocols, verifications, templates] = await Promise.all([
      db.protocol.findMany({ where: { ...live, usedEquipment: { some: { equipmentId: c.equipmentId } } } }),
      db.equipmentVerification.findMany({
        where: { ...live, equipmentId: c.equipmentId, id: c.sourceId ? { not: c.sourceId } : undefined },
      }),
      db.formulaTemplate.findMany({
        where: { laboratoryId: c.laboratoryId, equipmentMapJson: { contains: c.equipmentId } },
        select: { id: true, equipmentMapJson: true },
      }),
    ]);
    const templateIds = templates
      .filter((t) => Object.values(parseJson<Record<string, string>>(t.equipmentMapJson, {})).includes(c.equipmentId!))
      .map((t) => t.id);
    const methods = templateIds.length
      ? await db.methodVerification.findMany({ where: { ...live, methodTemplateId: { in: templateIds } } })
      : [];
    items.push(
      ...protocols.map((p) => ({ targetType: "PROTOCOL", targetId: p.id, targetNumber: p.code, targetDate: p.date })),
      ...verifications.map((v) => ({ targetType: "EQUIPMENT_VERIFICATION", targetId: v.id, targetNumber: v.number, targetDate: v.date })),
      ...methods.map((v) => ({ targetType: "METHOD_VERIFICATION", targetId: v.id, targetNumber: v.number, targetDate: v.date }))
    );
  }
  if (c.source === "REFERENCE_MATERIAL" && c.sourceId) {
    const verifications = await db.equipmentVerification.findMany({
      where: { ...live, references: { some: { referenceMaterialId: c.sourceId } } },
    });
    items.push(
      ...verifications.map((v) => ({ targetType: "EQUIPMENT_VERIFICATION", targetId: v.id, targetNumber: v.number, targetDate: v.date }))
    );
  }
  const { count } = await db.impactItem.createMany({ data: items.map((i) => ({ caseId, ...i })), skipDuplicates: true });
  return count;
}

export interface OpenCaseInput {
  laboratoryId: string;
  source: NonconformitySource;
  sourceId?: string | null;
  equipmentId?: string | null;
  description: string;
  /** Date of the failed check; the last good state is searched before it. */
  failedAt?: Date;
  lastGoodAt?: Date | null;
  userId?: string | null;
}

export async function openCase(input: OpenCaseInput) {
  const { laboratoryId, source, sourceId, equipmentId } = input;
  if (sourceId) {
    const existing = await prisma.nonconformityCase.findFirst({ where: { laboratoryId, source, sourceId, status: { not: "CLOSED" } } });
    if (existing) return existing;
  }
  const lastGoodAt =
    input.lastGoodAt !== undefined
      ? input.lastGoodAt
      : equipmentId
        ? await lastGoodDate(equipmentId, input.failedAt ?? new Date())
        : null;
  const number = await nextNumber(laboratoryId, "nonconformity");
  const { created, impacts } = await prisma.$transaction(async (tx) => {
    const created = await tx.nonconformityCase.create({
      data: {
        laboratoryId, number, source, sourceId, equipmentId,
        description: input.description,
        lastGoodAt,
        openedById: input.userId,
      },
    });
    const impacts = await collectImpacts(created.id, tx);
    await notify(laboratoryId, {
      type: "NONCONFORMITY",
      title: `Nomuvofiqlik ochildi: ${number}`,
      body: `${input.description}. Ta’sirlangan hujjatlar: ${impacts}`,
      link: `/nonconformities/${created.id}`,
    }, {}, tx);
    return { created, impacts };
  });
  await logAudit({
    userId: input.userId, laboratoryId, action: "OPEN", entityType: "NonconformityCase", entityId: created.id,
    details: { number, impacts, lastGoodAt },
  });
  return created;
}

/** Failed check of an instrument: it may not be used and its past results are reviewed. */
export async function blockEquipment(input: Omit<OpenCaseInput, "source"> & { equipmentId: string }) {
  await prisma.equipmentCatalog.update({ where: { id: input.equipmentId }, data: { status: "BLOCKED" } });
  return openCase({ ...input, source: "EQUIPMENT" });
}
