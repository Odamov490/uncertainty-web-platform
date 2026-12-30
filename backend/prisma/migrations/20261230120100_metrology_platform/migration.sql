-- CreateEnum
CREATE TYPE "EquipmentCategory" AS ENUM ('MEASURING_INSTRUMENT', 'TESTING_EQUIPMENT', 'AUXILIARY');

-- CreateEnum
CREATE TYPE "ReferenceMaterialKind" AS ENUM ('CRM', 'ETALON', 'ISH_STANDARTI');

-- CreateEnum
CREATE TYPE "ReferenceMaterialStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'DEPLETED');

-- CreateEnum
CREATE TYPE "NormativeDocumentType" AS ENUM ('GOST', 'ISO', 'ILI_STANDARTI', 'USLUB', 'ICHKI');

-- CreateEnum
CREATE TYPE "NormativeDocumentStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'REPLACED');

-- CreateEnum
CREATE TYPE "AuthorizationKind" AS ENUM ('METHOD', 'EQUIPMENT');

-- CreateEnum
CREATE TYPE "NonconformitySource" AS ENUM ('EQUIPMENT', 'REFERENCE_MATERIAL', 'ENVIRONMENT', 'QC', 'PT');

-- CreateEnum
CREATE TYPE "NonconformityStatus" AS ENUM ('OPEN', 'ASSESSING', 'CLOSED');

-- CreateEnum
CREATE TYPE "ImpactDecision" AS ENUM ('TASIR_YOQ', 'QAYTA_SINOV', 'HISOBOTNI_TUZATISH', 'MIJOZGA_XABAR');

-- DropIndex
DROP INDEX "EquipmentVerification_number_key";

-- DropIndex
DROP INDEX "MethodVerification_number_key";

-- DropIndex
DROP INDEX "ProficiencyTest_number_key";

-- DropIndex
DROP INDEX "Protocol_code_key";

-- AlterTable
ALTER TABLE "ControlSeries" ADD COLUMN     "laboratoryId" TEXT,
ADD COLUMN     "methodTemplateId" TEXT,
ADD COLUMN     "referenceMaterialId" TEXT,
ADD COLUMN     "rules" TEXT NOT NULL DEFAULT 'R1_3S,R2_2OF3_2S,R3_8_SIDE,R4_6_DRIFT',
ALTER COLUMN "equipmentId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "EquipmentCatalog" ADD COLUMN     "category" "EquipmentCategory" NOT NULL DEFAULT 'MEASURING_INSTRUMENT',
ADD COLUMN     "commissionedAt" TIMESTAMP(3),
ADD COLUMN     "locationId" TEXT,
ADD COLUMN     "manufacturer" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "resolution" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "responsibleId" TEXT,
ADD COLUMN     "stateControl" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "FormulaTemplate" ADD COLUMN     "equipmentMapJson" TEXT NOT NULL DEFAULT '{}',
ADD COLUMN     "methodDocumentId" TEXT,
ADD COLUMN     "normDocumentId" TEXT;

-- AlterTable
ALTER TABLE "Laboratory" ADD COLUMN     "calcMode" TEXT NOT NULL DEFAULT 'gum',
ADD COLUMN     "coverageMethod" TEXT NOT NULL DEFAULT 'student_t';

-- AlterTable
ALTER TABLE "ProficiencyTest" ADD COLUMN     "actionStatus" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Protocol" ADD COLUMN     "coverageMethod" TEXT NOT NULL DEFAULT 'student_t',
ADD COLUMN     "methodDocumentId" TEXT,
ADD COLUMN     "normDocumentId" TEXT,
ADD COLUMN     "overrideReason" TEXT NOT NULL DEFAULT '';

-- Control charts now belong to the laboratory directly; existing ones inherit it from their equipment.
UPDATE "ControlSeries" s SET "laboratoryId" = e."laboratoryId" FROM "EquipmentCatalog" e WHERE e."id" = s."equipmentId";
ALTER TABLE "ControlSeries" ALTER COLUMN "laboratoryId" SET NOT NULL;

-- CreateTable
CREATE TABLE "Setting" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "valueJson" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "dedupeKey" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tempMin" DOUBLE PRECISION,
    "tempMax" DOUBLE PRECISION,
    "humidityMin" DOUBLE PRECISION,
    "humidityMax" DOUBLE PRECISION,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MetrologicalRecord" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "typeCode" TEXT NOT NULL,
    "performedBy" TEXT NOT NULL DEFAULT '',
    "certificateNo" TEXT NOT NULL DEFAULT '',
    "performedAt" TIMESTAMP(3) NOT NULL,
    "validUntil" TIMESTAMP(3),
    "conformity" "MethodConclusion",
    "correctionDataJson" TEXT NOT NULL DEFAULT '{}',
    "attachmentPath" TEXT,
    "attachmentName" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetrologicalRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceMaterial" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "kind" "ReferenceMaterialKind" NOT NULL,
    "name" TEXT NOT NULL,
    "producer" TEXT NOT NULL DEFAULT '',
    "lotNo" TEXT NOT NULL DEFAULT '',
    "certificateNo" TEXT NOT NULL DEFAULT '',
    "certifiedValue" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "expandedUncertainty" TEXT NOT NULL DEFAULT '',
    "k" TEXT NOT NULL DEFAULT '2',
    "validUntil" TIMESTAMP(3),
    "storageNote" TEXT NOT NULL DEFAULT '',
    "quantityRemaining" TEXT NOT NULL DEFAULT '',
    "status" "ReferenceMaterialStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReferenceMaterial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NormativeDocument" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "docType" "NormativeDocumentType" NOT NULL,
    "status" "NormativeDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "effectiveFrom" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "replacedById" TEXT,
    "url" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NormativeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UncertaintyBudget" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "methodTemplateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sourcesJson" TEXT NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UncertaintyBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScopeItem" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "productGroup" TEXT NOT NULL DEFAULT '',
    "indicatorName" TEXT NOT NULL,
    "normDocText" TEXT NOT NULL DEFAULT '',
    "methodDocText" TEXT NOT NULL DEFAULT '',
    "methodTemplateId" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScopeItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScopeItemEquipment" (
    "scopeItemId" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,

    CONSTRAINT "ScopeItemEquipment_pkey" PRIMARY KEY ("scopeItemId","equipmentId")
);

-- CreateTable
CREATE TABLE "ProtocolEquipment" (
    "protocolId" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,

    CONSTRAINT "ProtocolEquipment_pkey" PRIMARY KEY ("protocolId","equipmentId")
);

-- CreateTable
CREATE TABLE "EquipmentVerificationReference" (
    "verificationId" TEXT NOT NULL,
    "referenceMaterialId" TEXT NOT NULL,

    CONSTRAINT "EquipmentVerificationReference_pkey" PRIMARY KEY ("verificationId","referenceMaterialId")
);

-- CreateTable
CREATE TABLE "QcPlanItem" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "intervalDays" INTEGER NOT NULL DEFAULT 90,
    "responsibleId" TEXT,
    "nextDueAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QcPlanItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QcActivity" (
    "id" TEXT NOT NULL,
    "planItemId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "result" TEXT NOT NULL DEFAULT '',
    "conclusion" TEXT NOT NULL DEFAULT '',
    "controlSeriesId" TEXT,
    "proficiencyTestId" TEXT,
    "performedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QcActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnvironmentLog" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "measuredAt" TIMESTAMP(3) NOT NULL,
    "temperature" DOUBLE PRECISION,
    "humidity" DOUBLE PRECISION,
    "outOfRange" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnvironmentLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Authorization" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "AuthorizationKind" NOT NULL,
    "refId" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),
    "grantedById" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Authorization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NonconformityCase" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "source" "NonconformitySource" NOT NULL,
    "sourceId" TEXT,
    "equipmentId" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastGoodAt" TIMESTAMP(3),
    "status" "NonconformityStatus" NOT NULL DEFAULT 'OPEN',
    "conclusion" TEXT NOT NULL DEFAULT '',
    "openedById" TEXT,
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NonconformityCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImpactItem" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "targetNumber" TEXT NOT NULL,
    "targetDate" TEXT NOT NULL DEFAULT '',
    "decision" "ImpactDecision",
    "comment" TEXT NOT NULL DEFAULT '',
    "completedAt" TIMESTAMP(3),
    "responsibleId" TEXT,

    CONSTRAINT "ImpactItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SoftwareValidationRecord" (
    "id" TEXT NOT NULL,
    "laboratoryId" TEXT NOT NULL,
    "appVersion" TEXT NOT NULL,
    "runById" TEXT,
    "total" INTEGER NOT NULL,
    "passed" INTEGER NOT NULL,
    "failed" INTEGER NOT NULL,
    "resultJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SoftwareValidationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NumberSequence" (
    "laboratoryId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "NumberSequence_pkey" PRIMARY KEY ("laboratoryId","kind","year")
);

-- CreateIndex
CREATE UNIQUE INDEX "Setting_laboratoryId_key_key" ON "Setting"("laboratoryId", "key");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_dedupeKey_key" ON "Notification"("userId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "Location_laboratoryId_name_key" ON "Location"("laboratoryId", "name");

-- CreateIndex
CREATE INDEX "MetrologicalRecord_equipmentId_performedAt_idx" ON "MetrologicalRecord"("equipmentId", "performedAt");

-- CreateIndex
CREATE INDEX "MetrologicalRecord_laboratoryId_validUntil_idx" ON "MetrologicalRecord"("laboratoryId", "validUntil");

-- CreateIndex
CREATE INDEX "ReferenceMaterial_laboratoryId_validUntil_idx" ON "ReferenceMaterial"("laboratoryId", "validUntil");

-- CreateIndex
CREATE UNIQUE INDEX "NormativeDocument_laboratoryId_code_key" ON "NormativeDocument"("laboratoryId", "code");

-- CreateIndex
CREATE INDEX "UncertaintyBudget_laboratoryId_methodTemplateId_idx" ON "UncertaintyBudget"("laboratoryId", "methodTemplateId");

-- CreateIndex
CREATE INDEX "ScopeItem_laboratoryId_idx" ON "ScopeItem"("laboratoryId");

-- CreateIndex
CREATE INDEX "ScopeItemEquipment_equipmentId_idx" ON "ScopeItemEquipment"("equipmentId");

-- CreateIndex
CREATE INDEX "ProtocolEquipment_equipmentId_idx" ON "ProtocolEquipment"("equipmentId");

-- CreateIndex
CREATE INDEX "EquipmentVerificationReference_referenceMaterialId_idx" ON "EquipmentVerificationReference"("referenceMaterialId");

-- CreateIndex
CREATE INDEX "QcPlanItem_laboratoryId_nextDueAt_idx" ON "QcPlanItem"("laboratoryId", "nextDueAt");

-- CreateIndex
CREATE INDEX "QcActivity_planItemId_date_idx" ON "QcActivity"("planItemId", "date");

-- CreateIndex
CREATE INDEX "EnvironmentLog_locationId_measuredAt_idx" ON "EnvironmentLog"("locationId", "measuredAt");

-- CreateIndex
CREATE INDEX "EnvironmentLog_laboratoryId_measuredAt_idx" ON "EnvironmentLog"("laboratoryId", "measuredAt");

-- CreateIndex
CREATE INDEX "Authorization_laboratoryId_idx" ON "Authorization"("laboratoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Authorization_userId_kind_refId_key" ON "Authorization"("userId", "kind", "refId");

-- CreateIndex
CREATE INDEX "NonconformityCase_laboratoryId_status_idx" ON "NonconformityCase"("laboratoryId", "status");

-- CreateIndex
CREATE INDEX "NonconformityCase_equipmentId_idx" ON "NonconformityCase"("equipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "NonconformityCase_laboratoryId_number_key" ON "NonconformityCase"("laboratoryId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "ImpactItem_caseId_targetType_targetId_key" ON "ImpactItem"("caseId", "targetType", "targetId");

-- CreateIndex
CREATE INDEX "SoftwareValidationRecord_laboratoryId_createdAt_idx" ON "SoftwareValidationRecord"("laboratoryId", "createdAt");

-- CreateIndex
CREATE INDEX "ControlSeries_laboratoryId_idx" ON "ControlSeries"("laboratoryId");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentVerification_laboratoryId_number_key" ON "EquipmentVerification"("laboratoryId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "MethodVerification_laboratoryId_number_key" ON "MethodVerification"("laboratoryId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "ProficiencyTest_laboratoryId_number_key" ON "ProficiencyTest"("laboratoryId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Protocol_laboratoryId_code_key" ON "Protocol"("laboratoryId", "code");

-- AddForeignKey
ALTER TABLE "EquipmentCatalog" ADD CONSTRAINT "EquipmentCatalog_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentCatalog" ADD CONSTRAINT "EquipmentCatalog_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormulaTemplate" ADD CONSTRAINT "FormulaTemplate_normDocumentId_fkey" FOREIGN KEY ("normDocumentId") REFERENCES "NormativeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormulaTemplate" ADD CONSTRAINT "FormulaTemplate_methodDocumentId_fkey" FOREIGN KEY ("methodDocumentId") REFERENCES "NormativeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Protocol" ADD CONSTRAINT "Protocol_normDocumentId_fkey" FOREIGN KEY ("normDocumentId") REFERENCES "NormativeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Protocol" ADD CONSTRAINT "Protocol_methodDocumentId_fkey" FOREIGN KEY ("methodDocumentId") REFERENCES "NormativeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlSeries" ADD CONSTRAINT "ControlSeries_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlSeries" ADD CONSTRAINT "ControlSeries_methodTemplateId_fkey" FOREIGN KEY ("methodTemplateId") REFERENCES "FormulaTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlSeries" ADD CONSTRAINT "ControlSeries_referenceMaterialId_fkey" FOREIGN KEY ("referenceMaterialId") REFERENCES "ReferenceMaterial"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setting" ADD CONSTRAINT "Setting_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MetrologicalRecord" ADD CONSTRAINT "MetrologicalRecord_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MetrologicalRecord" ADD CONSTRAINT "MetrologicalRecord_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "EquipmentCatalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceMaterial" ADD CONSTRAINT "ReferenceMaterial_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NormativeDocument" ADD CONSTRAINT "NormativeDocument_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NormativeDocument" ADD CONSTRAINT "NormativeDocument_replacedById_fkey" FOREIGN KEY ("replacedById") REFERENCES "NormativeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UncertaintyBudget" ADD CONSTRAINT "UncertaintyBudget_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UncertaintyBudget" ADD CONSTRAINT "UncertaintyBudget_methodTemplateId_fkey" FOREIGN KEY ("methodTemplateId") REFERENCES "FormulaTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScopeItem" ADD CONSTRAINT "ScopeItem_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScopeItem" ADD CONSTRAINT "ScopeItem_methodTemplateId_fkey" FOREIGN KEY ("methodTemplateId") REFERENCES "FormulaTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScopeItemEquipment" ADD CONSTRAINT "ScopeItemEquipment_scopeItemId_fkey" FOREIGN KEY ("scopeItemId") REFERENCES "ScopeItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScopeItemEquipment" ADD CONSTRAINT "ScopeItemEquipment_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "EquipmentCatalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtocolEquipment" ADD CONSTRAINT "ProtocolEquipment_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "Protocol"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtocolEquipment" ADD CONSTRAINT "ProtocolEquipment_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "EquipmentCatalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentVerificationReference" ADD CONSTRAINT "EquipmentVerificationReference_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "EquipmentVerification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentVerificationReference" ADD CONSTRAINT "EquipmentVerificationReference_referenceMaterialId_fkey" FOREIGN KEY ("referenceMaterialId") REFERENCES "ReferenceMaterial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QcPlanItem" ADD CONSTRAINT "QcPlanItem_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QcActivity" ADD CONSTRAINT "QcActivity_planItemId_fkey" FOREIGN KEY ("planItemId") REFERENCES "QcPlanItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QcActivity" ADD CONSTRAINT "QcActivity_controlSeriesId_fkey" FOREIGN KEY ("controlSeriesId") REFERENCES "ControlSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QcActivity" ADD CONSTRAINT "QcActivity_proficiencyTestId_fkey" FOREIGN KEY ("proficiencyTestId") REFERENCES "ProficiencyTest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvironmentLog" ADD CONSTRAINT "EnvironmentLog_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvironmentLog" ADD CONSTRAINT "EnvironmentLog_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Authorization" ADD CONSTRAINT "Authorization_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Authorization" ADD CONSTRAINT "Authorization_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NonconformityCase" ADD CONSTRAINT "NonconformityCase_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NonconformityCase" ADD CONSTRAINT "NonconformityCase_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "EquipmentCatalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImpactItem" ADD CONSTRAINT "ImpactItem_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "NonconformityCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SoftwareValidationRecord" ADD CONSTRAINT "SoftwareValidationRecord_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NumberSequence" ADD CONSTRAINT "NumberSequence_laboratoryId_fkey" FOREIGN KEY ("laboratoryId") REFERENCES "Laboratory"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Existing data. Additive only: no row is removed.
-- ---------------------------------------------------------------------------

-- Existing protocols were calculated with the fixed k of table G.1; keep that rule for them.
UPDATE "Protocol" SET "coverageMethod" = 'table_g1' WHERE "calcMode" <> 'legacy';

-- Laboratories that had chosen something Student t cannot express keep their choice.
UPDATE "Laboratory" SET "coverageMethod" = 'table_g1'
WHERE "coverageDistribution" = 'rectangular' OR "coverageProbability" NOT IN (95, 95.45);

-- Existing calibration data becomes the first entry of the confirmation history.
INSERT INTO "MetrologicalRecord"
  ("id", "laboratoryId", "equipmentId", "typeCode", "certificateNo", "performedAt", "validUntil", "notes", "updatedAt")
SELECT 'mr_' || md5(e."id" || ':initial'), e."laboratoryId", e."id", 'KALIBRLASH', e."certificateNo",
       e."calibratedAt", e."validUntil", 'Uskuna kartasidan ko‘chirildi', CURRENT_TIMESTAMP
FROM "EquipmentCatalog" e
WHERE e."calibratedAt" IS NOT NULL;

-- JSON columns: a malformed row is skipped, it must not stop the deployment.
DO $$
DECLARE
  p RECORD;
BEGIN
  FOR p IN SELECT "id", "laboratoryId", "equipmentJson", "correlationsJson" FROM "Protocol" LOOP
    BEGIN
      INSERT INTO "ProtocolEquipment" ("protocolId", "equipmentId")
      SELECT DISTINCT p."id", e."id"
      FROM jsonb_array_elements(p."equipmentJson"::jsonb) item
      JOIN "EquipmentCatalog" e ON e."id" = item->>'id' AND e."laboratoryId" = p."laboratoryId"
      ON CONFLICT DO NOTHING;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'equipment of protocol % skipped: %', p."id", SQLERRM;
    END;
    -- Before this version an empty r meant "estimate it from the data".
    BEGIN
      UPDATE "Protocol" SET "correlationsJson" = (
        SELECT COALESCE(jsonb_agg(
          CASE WHEN (c.item->>'r') IS NULL AND NOT (c.item ? 'auto')
               THEN c.item || '{"auto": true}'::jsonb ELSE c.item END ORDER BY c.n), '[]'::jsonb)::text
        FROM jsonb_array_elements(p."correlationsJson"::jsonb) WITH ORDINALITY AS c(item, n)
      )
      WHERE "id" = p."id" AND p."correlationsJson" NOT IN ('[]', '');
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'correlations of protocol % skipped: %', p."id", SQLERRM;
    END;
  END LOOP;
END
$$;
