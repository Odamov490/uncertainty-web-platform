import type { EquipmentStatus, Prisma } from "@prisma/client";
import { dueState } from "../../../shared/src/index";
import { prisma } from "../lib/prisma";

type Db = Prisma.TransactionClient;

export interface StatusFields {
  status: EquipmentStatus;
  validUntil: Date | null;
  nextVerificationDue: Date | null;
}

/** BLOCKED and RETIRED are decisions of people; the other states follow from the due dates. */
export function effectiveStatus(eq: StatusFields, reminderDays: number[], now = new Date()): EquipmentStatus {
  if (eq.status === "BLOCKED" || eq.status === "RETIRED") return eq.status;
  return dueState([eq.validUntil, eq.nextVerificationDue], reminderDays, now);
}

/**
 * The equipment card shows the state of its newest records: certificate of the
 * latest one, and the earliest expiry among the latest record of each type.
 */
export async function syncConfirmations(equipmentId: string, db: Db = prisma) {
  const records = await db.metrologicalRecord.findMany({
    where: { equipmentId },
    orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }],
  });
  if (!records.length) return;
  const latestByType = [...new Map([...records].reverse().map((r) => [r.typeCode, r])).values()];
  const expiries = latestByType.map((r) => r.validUntil).filter((d): d is Date => Boolean(d));
  await db.equipmentCatalog.update({
    where: { id: equipmentId },
    data: {
      certificateNo: records[0].certificateNo,
      calibratedAt: records[0].performedAt,
      validUntil: expiries.length ? new Date(Math.min(...expiries.map(Number))) : null,
    },
  });
}
