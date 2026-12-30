import { prisma } from "./prisma";

const PREFIX = {
  protocol: "NA",
  equipmentVerification: "VR-EQ",
  methodVerification: "VR-ME",
  proficiency: "PT",
  nonconformity: "NC",
} as const;

/** Consecutive per laboratory, document kind and year: NA-2026-0001. */
export async function nextNumber(laboratoryId: string, kind: keyof typeof PREFIX): Promise<string> {
  const year = new Date().getFullYear();
  // One statement, so two simultaneous requests can never receive the same number.
  const [row] = await prisma.$queryRaw<Array<{ last: number }>>`
    INSERT INTO "NumberSequence" ("laboratoryId", "kind", "year", "last")
    VALUES (${laboratoryId}, ${kind}, ${year}, 1)
    ON CONFLICT ("laboratoryId", "kind", "year") DO UPDATE SET "last" = "NumberSequence"."last" + 1
    RETURNING "last"`;
  return `${PREFIX[kind]}-${year}-${String(row.last).padStart(4, "0")}`;
}
