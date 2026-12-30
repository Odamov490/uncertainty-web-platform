import "dotenv/config";
import { PrismaClient, Role } from "@prisma/client";
import { CATEGORY_RANK, FORMULA_PRESETS, calculateGum, parseNum } from "../../shared/src/index";
import { hashPassword, makeVerifyToken } from "../src/utils/auth";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = (process.env.ADMIN_PASSWORD || "").trim();
  const adminFullName = (process.env.ADMIN_FULLNAME || "Abdurashidov D.A.").trim();

  const lab = await prisma.laboratory.upsert({
    where: { code: "SLM" },
    update: {},
    create: { code: "SLM", name: "SLM laboratoriyasi" },
  });
  const laboratoryId = lab.id;

  let adminId: string | null = null;
  if (adminEmail && adminPassword) {
    const admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: { fullName: adminFullName, role: Role.ADMIN, isActive: true, isPlatformAdmin: true },
      create: {
        laboratoryId,
        isPlatformAdmin: true,
        email: adminEmail,
        passwordHash: hashPassword(adminPassword),
        fullName: adminFullName,
        category: "Laboratoriya mudiri",
        role: Role.ADMIN,
      },
    });
    adminId = admin.id;
    console.log(`ADMIN user ensured: ${adminEmail}`);
  } else {
    console.log("Skipping ADMIN creation (set ADMIN_EMAIL and ADMIN_PASSWORD in .env to create).");
  }

  const equipmentSeed = [
    { code: "EQ-F-01", param: "F", name: "Razrivnoy mashina", range: "0-1000", unit: "N", error: "0.36", mode: "pct", serialNumber: "RM-2026-01" },
    { code: "EQ-L-01", param: "l", name: "Lineyka", range: "0-300", unit: "mm", error: "0.06", mode: "pct", serialNumber: "LN-2026-02" },
    { code: "EQ-B-01", param: "b", name: "Shtangensirkul", range: "0-125", unit: "mm", error: "0.02", mode: "abs", serialNumber: "SH-2026-03" },
    { code: "EQ-M-01", param: "m", name: "Tarozi", range: "0-200", unit: "g", error: "0.01", mode: "abs", serialNumber: "TR-2026-04" },
    { code: "EQ-V-01", param: "V", name: "Menzurka", range: "0-100", unit: "cm³", error: "0.05", mode: "abs", serialNumber: "MZ-2026-05" },
    { code: "EQ-U-01", param: "U", name: "Voltmetr", range: "0-500", unit: "V", error: "0.2", mode: "abs", serialNumber: "VM-2026-06" },
    { code: "EQ-I-01", param: "I", name: "Ampermetr", range: "0-10", unit: "A", error: "0.05", mode: "abs", serialNumber: "AM-2026-07" },
    { code: "EQ-A-01", param: "a", name: "Mikrometr", range: "0-50", unit: "mm", error: "0.02", mode: "abs", serialNumber: "MK-2026-08" },
  ];

  for (const eq of equipmentSeed) {
    await prisma.equipmentCatalog.upsert({
      where: { laboratoryId_code: { laboratoryId, code: eq.code } },
      update: { param: eq.param, name: eq.name, range: eq.range, unit: eq.unit, error: eq.error, mode: eq.mode },
      create: { ...eq, laboratoryId },
    });
  }

  for (const preset of FORMULA_PRESETS) {
    const system = await prisma.formulaTemplate.findFirst({
      where: { key: preset.key, laboratoryId: null },
      select: { id: true },
    });
    await prisma.formulaTemplate.upsert({
      where: { id: system?.id ?? "" },
      update: {
        name: preset.name,
        description: preset.description,
        normStd: preset.normStd,
        methodStd: preset.methodStd,
        resultSymbol: preset.resultSymbol,
        resultUnit: preset.resultUnit,
        formula: preset.formula,
        variablesJson: JSON.stringify(preset.variables),
        defaultMetaJson: JSON.stringify(preset.meta),
        defaultEquipmentJson: JSON.stringify(preset.equipment),
        defaultRowsJson: JSON.stringify(preset.rows),
        defaultCorrelationsJson: JSON.stringify(preset.correlations),
        normMin: preset.normMin,
        normMax: preset.normMax,
        isSystem: true,
      },
      create: {
        key: preset.key,
        name: preset.name,
        description: preset.description,
        normStd: preset.normStd,
        methodStd: preset.methodStd,
        resultSymbol: preset.resultSymbol,
        resultUnit: preset.resultUnit,
        formula: preset.formula,
        variablesJson: JSON.stringify(preset.variables),
        defaultMetaJson: JSON.stringify(preset.meta),
        defaultEquipmentJson: JSON.stringify(preset.equipment),
        defaultRowsJson: JSON.stringify(preset.rows),
        defaultCorrelationsJson: JSON.stringify(preset.correlations),
        normMin: preset.normMin,
        normMax: preset.normMax,
        isSystem: true,
      },
    });
  }

  // Seed sample GOST 15588-2014 protocol if absent
  const existingProto = await prisma.protocol.findUnique({ where: { code: "SLM-2026-0001" } });
  if (!existingProto) {
    const p = FORMULA_PRESETS[0];
    const numericMeta = Object.fromEntries(
      p.variables.map((v) => [
        v,
        {
          unit: p.meta[v].unit,
          U: parseNum(p.meta[v].U) || 0,
          k: parseNum(p.meta[v].k) || 2,
          mode: p.meta[v].mode,
        },
      ])
    );
    const numericRows = p.rows.map((r) =>
      Object.fromEntries(p.variables.map((v) => [v, parseNum(r[v])]))
    );
    const lastResult = calculateGum({
      resultSymbol: p.resultSymbol,
      resultUnit: p.resultUnit,
      formula: p.formula,
      variables: p.variables,
      meta: numericMeta,
      rows: numericRows,
      correlations: p.correlations,
      normMin: parseNum(p.normMin),
      normMax: parseNum(p.normMax),
      precisionMode: "auto",
      calcMode: "gum",
      coverageProbability: 95.45,
    });

    await prisma.protocol.create({
      data: {
        laboratoryId,
        code: "SLM-2026-0001",
        date: "2026-12-23",
        product: "Issiqlik izolyatsiya plitasi",
        normStd: p.normStd,
        methodStd: p.methodStd,
        status: "DRAFT",
        resultSymbol: p.resultSymbol,
        resultUnit: p.resultUnit,
        formula: p.formula,
        variablesJson: JSON.stringify(p.variables),
        metaJson: JSON.stringify(p.meta),
        equipmentJson: JSON.stringify(p.equipment),
        equipmentSnapshotJson: JSON.stringify(p.equipment),
        correlationsJson: JSON.stringify(p.correlations),
        normMin: p.normMin,
        normMax: p.normMax,
        precisionMode: "auto",
        calcMode: "gum",
        coverageProbability: 95.45,
        verifyToken: makeVerifyToken(),
        lastResultJson: JSON.stringify(lastResult),
        createdById: adminId,
        updatedById: adminId,
        measurements: {
          create: p.rows.map((row, idx) => ({
            rowIndex: idx,
            valuesJson: JSON.stringify(row),
          })),
        },
        executors: {
          create: [
            {
              category: "Sektor boshlig‘i",
              name: "Karimov S.F.",
              rank: CATEGORY_RANK["Sektor boshlig‘i"],
            },
            {
              category: "Yetakchi mutaxassis",
              name: "Alimov B.R.",
              rank: CATEGORY_RANK["Yetakchi mutaxassis"],
            },
          ],
        },
      },
    });
  }

  await prisma.laboratory.updateMany({
    where: { id: laboratoryId, protocolSeq: 0 },
    data: { protocolSeq: 1 },
  });

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
