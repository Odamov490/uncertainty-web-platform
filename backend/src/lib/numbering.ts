import { prisma } from "./prisma";

const SEQUENCES = {
  protocol: { field: "protocolSeq", tag: "" },
  equipmentVerification: { field: "equipmentVerSeq", tag: "EQ-" },
  methodVerification: { field: "methodVerSeq", tag: "ME-" },
  proficiency: { field: "proficiencySeq", tag: "PT-" },
} as const;

/** Atomic per-laboratory numbering, e.g. SLM-2026-0007 or SLM-ME-2026-0003. */
export async function nextNumber(laboratoryId: string, kind: keyof typeof SEQUENCES): Promise<string> {
  const { field, tag } = SEQUENCES[kind];
  const lab = await prisma.laboratory.update({
    where: { id: laboratoryId },
    data: { [field]: { increment: 1 } },
  });
  return `${lab.code}-${tag}${new Date().getFullYear()}-${String(lab[field]).padStart(4, "0")}`;
}
