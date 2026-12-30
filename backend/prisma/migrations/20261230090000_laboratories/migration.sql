-- CreateEnum
CREATE TYPE "LaboratoryStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- DropIndex
DROP INDEX "EquipmentCatalog_code_key";

-- DropIndex
DROP INDEX "FormulaTemplate_key_key";

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "laboratoryId" TEXT;

-- AlterTable
ALTER TABLE "ControlSeries" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EquipmentCatalog" ADD COLUMN     "laboratoryId" TEXT;

-- AlterTable
ALTER TABLE "EquipmentVerification" ADD COLUMN     "laboratoryId" TEXT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "FormulaTemplate" ADD COLUMN     "laboratoryId" TEXT;

-- AlterTable
ALTER TABLE "MethodVerification" ADD COLUMN     "laboratoryId" TEXT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Protocol" ADD COLUMN     "coverageDistribution" TEXT NOT NULL DEFAULT 'normal',
ADD COLUMN     "laboratoryId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isPlatformAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "laboratoryId" TEXT,
ALTER COLUMN "role" SET DEFAULT 'EXECUTOR';

-- CreateTable
CREATE TABLE "Laboratory" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalName" TEXT NOT NULL DEFAULT '',
    "accreditationNo" TEXT NOT NULL DEFAULT '',
    "accreditationBody" TEXT NOT NULL DEFAULT '',
    "accreditedUntil" TIMESTAMP(3),
    "address" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "headName" TEXT NOT NULL DEFAULT '',
    "scope" TEXT NOT NULL DEFAULT '',
    "coverageDistribution" TEXT NOT NULL DEFAULT 'normal',
    "coverageProbability" DOUBLE PRECISION NOT NULL DEFAULT 95.45,
    "status" "LaboratoryStatus" NOT NULL DEFAULT 'ACTIVE',
    "protocolSeq" INTEGER NOT NULL DEFAULT 0,
    "equipmentVerSeq" INTEGER NOT NULL DEFAULT 0,
    "methodVerSeq" INTEGER NOT NULL DEFAULT 0,
    "proficiencySeq" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Laboratory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProficiencyTest" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "scheme" TEXT NOT NULL DEFAULT '',
    "round" TEXT NOT NULL DEFAULT '',
    "date" TEXT NOT NULL,
    "analyte" TEXT NOT NULL DEFAULT '',
    "methodStandard" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "dataJson" TEXT NOT NULL DEFAULT '{}',
    "resultJson" TEXT NOT NULL DEFAULT '{}',
    "conclusion" TEXT NOT NULL,
    "correctiveAction" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProficiencyTest_pkey" PRIMARY KEY ("id")
);

-- Existing records become the property of the first laboratory (SLM)
INSERT INTO "Laboratory" ("id", "code", "name", "updatedAt", "protocolSeq", "equipmentVerSeq", "methodVerSeq")
VALUES ('lab_default', 'SLM', 'SLM laboratoriyasi', CURRENT_TIMESTAMP,
    (SELECT COUNT(*) FROM "Protocol"),
    (SELECT COUNT(*) FROM "EquipmentVerification"),
    (SELECT COUNT(*) FROM "MethodVerification"));

UPDATE "User" SET "laboratoryId" = 'lab_default';
UPDATE "EquipmentCatalog" SET "laboratoryId" = 'lab_default';
UPDATE "Protocol" SET "laboratoryId" = 'lab_default';
UPDATE "EquipmentVerification" SET "laboratoryId" = 'lab_default';
UPDATE "MethodVerification" SET "laboratoryId" = 'lab_default';
UPDATE "AuditLog" SET "laboratoryId" = 'lab_default';
UPDATE "FormulaTemplate" SET "laboratoryId" = 'lab_default' WHERE "isSystem" = false;

ALTER TABLE "User" ALTER COLUMN "laboratoryId" SET NOT NULL;
ALTER TABLE "EquipmentCatalog" ALTER COLUMN "laboratoryId" SET NOT NULL;
ALTER TABLE "Protocol" ALTER COLUMN "laboratoryId" SET NOT NULL;
ALTER TABLE "EquipmentVerification" ALTER COLUMN "laboratoryId" SET NOT NULL;
ALTER TABLE "MethodVerification" ALTER COLUMN "laboratoryId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Laboratory_code_key" ON "Laboratory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ProficiencyTest_number_key" ON "ProficiencyTest"("number");

-- CreateIndex
CREATE INDEX "ProficiencyTest_laboratoryId_date_idx" ON "ProficiencyTest"("laboratoryId", "date");

-- CreateIndex
CREATE INDEX "AuditLog_laboratoryId_createdAt_idx" ON "AuditLog"("laboratoryId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentCatalog_laboratoryId_code_key" ON "EquipmentCatalog"("laboratoryId", "code");

-- CreateIndex
CREATE INDEX "EquipmentVerification_laboratoryId_idx" ON "EquipmentVerification"("laboratoryId");

-- CreateIndex
CREATE UNIQUE INDEX "FormulaTemplate_laboratoryId_key_key" ON "FormulaTemplate"("laboratoryId", "key");

-- CreateIndex
CREATE INDEX "MethodVerification_laboratoryId_idx" ON "MethodVerification"("laboratoryId");

-- CreateIndex
CREATE INDEX "Protocol_laboratoryId_updatedAt_idx" ON "Protocol"("laboratoryId", "updatedAt");

-- CreateIndex
CREATE INDEX "User_laboratoryId_idx" ON "User"("laboratoryId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentCatalog" ADD CONSTRAINT "EquipmentCatalog_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormulaTemplate" ADD CONSTRAINT "FormulaTemplate_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Protocol" ADD CONSTRAINT "Protocol_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentVerification" ADD CONSTRAINT "EquipmentVerification_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MethodVerification" ADD CONSTRAINT "MethodVerification_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProficiencyTest" ADD CONSTRAINT "ProficiencyTest_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProficiencyTest" ADD CONSTRAINT "ProficiencyTest_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

