import { PrismaClient, Role } from "@prisma/client";
import { CATEGORY_RANK, FORMULA_PRESETS, calculateGum, parseNum } from "../../shared/src/index";
import { hashPassword } from "../src/utils/auth";

const prisma = new PrismaClient();

async function main() {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || "Lab2026!";

  const users: Array<{
    email: string;
    fullName: string;
    category: string;
    role: Role;
  }> = [
    {
      email: "admin@s-lab.uz",
      fullName: "Abdurashidov D.A.",
      category: "Laboratoriya mudiri",
      role: Role.ADMIN,
    },
    {
      email: "reviewer@s-lab.uz",
      fullName: "Karimov S.F.",
      category: "Sektor boshlig‘i",
      role: Role.REVIEWER,
    },
    {
      email: "engineer@s-lab.uz",
      fullName: "Alimov B.R.",
      category: "Yetakchi mutaxassis",
      role: Role.ENGINEER,
    },
    {
      email: "viewer@s-lab.uz",
      fullName: "Toshmatova N.K.",
      category: "2-toifali muhandis",
      role: Role.VIEWER,
    },
  ];

  const userMap: Record<string, string> = {};
  for (const u of users) {
    const saved = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, category: u.category, role: u.role },
      create: {
        email: u.email,
        passwordHash: hashPassword(defaultPassword),
        fullName: u.fullName,
        category: u.category,
        role: u.role,
      },
    });
    userMap[u.email] = saved.id;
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
      where: { code: eq.code },
      update: eq,
      create: eq,
    });
  }

  for (const preset of FORMULA_PRESETS) {
    await prisma.formulaTemplate.upsert({
      where: { key: preset.key },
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

  // Seed one sample protocol based on GOST 15588-2014 if not already present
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
    });

    await prisma.protocol.create({
      data: {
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
        correlationsJson: JSON.stringify(p.correlations),
        normMin: p.normMin,
        normMax: p.normMax,
        precisionMode: "auto",
        lastResultJson: JSON.stringify(lastResult),
        createdById: userMap["engineer@s-lab.uz"],
        updatedById: userMap["engineer@s-lab.uz"],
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
        auditLogs: {
          create: {
            userId: userMap["admin@s-lab.uz"],
            action: "SEED_CREATE",
            entityType: "Protocol",
            entityId: "SLM-2026-0001",
            detailsJson: JSON.stringify({ source: "prisma/seed.ts" }),
          },
        },
      },
    });
  }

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
