-- Non-destructive upgrade to v2 metrology platform schema
-- All existing rows in Protocol, User, EquipmentCatalog, FormulaTemplate are preserved.

-- 1. EquipmentCatalog verification & registry fields
ALTER TABLE "EquipmentCatalog"
    ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "certificateNo" TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "calibratedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "validUntil" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "verificationIntervalDays" INTEGER NOT NULL DEFAULT 365,
    ADD COLUMN IF NOT EXISTS "lastVerifiedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "nextVerificationDue" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "status" "EquipmentStatus" NOT NULL DEFAULT 'ACTIVE';

-- 2. FormulaTemplate verification status & ownership
ALTER TABLE "FormulaTemplate"
    ADD COLUMN IF NOT EXISTS "ownerId" TEXT,
    ADD COLUMN IF NOT EXISTS "isPublic" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "verificationStatus" "MethodVerificationStatus" NOT NULL DEFAULT 'NOT_VERIFIED',
    ADD COLUMN IF NOT EXISTS "lastVerifiedAt" TIMESTAMP(3);

-- 3. Protocol v2 fields (keep existing rows untouched)
ALTER TABLE "Protocol"
    ADD COLUMN IF NOT EXISTS "templateId" TEXT,
    ADD COLUMN IF NOT EXISTS "calcMode" TEXT NOT NULL DEFAULT 'gum',
    ADD COLUMN IF NOT EXISTS "coverageProbability" DOUBLE PRECISION NOT NULL DEFAULT 95.45,
    ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "approvedById" TEXT,
    ADD COLUMN IF NOT EXISTS "verifyToken" TEXT,
    ADD COLUMN IF NOT EXISTS "equipmentSnapshotJson" TEXT NOT NULL DEFAULT '[]';

-- Backfill verifyToken for existing protocols so unique constraint succeeds
UPDATE "Protocol"
SET "verifyToken" = 'vt_' || substr(md5(random()::text || id || clock_timestamp()::text), 1, 24)
WHERE "verifyToken" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "Protocol_verifyToken_key" ON "Protocol"("verifyToken");

-- 4. ProtocolRevision (history snapshots when APPROVED protocols are revised)
CREATE TABLE IF NOT EXISTS "ProtocolRevision" (
    "id" TEXT NOT NULL,
    "protocolId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshotJson" TEXT NOT NULL,
    "changedById" TEXT,
    "reason" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProtocolRevision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProtocolRevision_protocolId_idx" ON "ProtocolRevision"("protocolId");

-- 5. EquipmentVerification (A1 multipoint, A2 control check, A3 comparison)
CREATE TABLE IF NOT EXISTS "EquipmentVerification" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "type" "EquipmentVerificationType" NOT NULL DEFAULT 'MULTIPOINT',
    "date" TEXT NOT NULL,
    "performedById" TEXT,
    "criteriaJson" TEXT NOT NULL DEFAULT '{}',
    "dataJson" TEXT NOT NULL DEFAULT '{}',
    "resultJson" TEXT,
    "conclusion" "EquipmentConclusion" NOT NULL DEFAULT 'YAROQLI',
    "conclusionNote" TEXT NOT NULL DEFAULT '',
    "status" "ProtocolStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "reviewedById" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "verifyToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentVerification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EquipmentVerification_number_key" ON "EquipmentVerification"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "EquipmentVerification_verifyToken_key" ON "EquipmentVerification"("verifyToken");
CREATE INDEX IF NOT EXISTS "EquipmentVerification_equipmentId_idx" ON "EquipmentVerification"("equipmentId");
CREATE INDEX IF NOT EXISTS "EquipmentVerification_status_idx" ON "EquipmentVerification"("status");

-- 6. ControlSeries & ControlPoint (Shewhart control charts)
CREATE TABLE IF NOT EXISTS "ControlSeries" (
    "id" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "centerValue" DOUBLE PRECISION,
    "sdValue" DOUBLE PRECISION,
    "baselineCount" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControlSeries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ControlSeries_equipmentId_idx" ON "ControlSeries"("equipmentId");

CREATE TABLE IF NOT EXISTS "ControlPoint" (
    "id" TEXT NOT NULL,
    "seriesId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "violation" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControlPoint_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ControlPoint_seriesId_idx" ON "ControlPoint"("seriesId");

-- 7. MethodVerification (B1-B7 blocks)
CREATE TABLE IF NOT EXISTS "MethodVerification" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "methodTemplateId" TEXT,
    "methodStandard" TEXT NOT NULL DEFAULT '',
    "analyte" TEXT NOT NULL DEFAULT '',
    "matrix" TEXT NOT NULL DEFAULT '',
    "date" TEXT NOT NULL,
    "performedById" TEXT,
    "blocksJson" TEXT NOT NULL DEFAULT '{}',
    "criteriaJson" TEXT NOT NULL DEFAULT '{}',
    "resultJson" TEXT,
    "conclusion" "MethodConclusion" NOT NULL DEFAULT 'MUVOFIQ',
    "conclusionNote" TEXT NOT NULL DEFAULT '',
    "status" "ProtocolStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "reviewedById" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "verifyToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MethodVerification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MethodVerification_number_key" ON "MethodVerification"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "MethodVerification_verifyToken_key" ON "MethodVerification"("verifyToken");
CREATE INDEX IF NOT EXISTS "MethodVerification_status_idx" ON "MethodVerification"("status");

-- Foreign keys (guarded for idempotency)
DO $$ BEGIN
    ALTER TABLE "ProtocolRevision" ADD CONSTRAINT "ProtocolRevision_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "Protocol"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "EquipmentVerification" ADD CONSTRAINT "EquipmentVerification_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "EquipmentCatalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "EquipmentVerification" ADD CONSTRAINT "EquipmentVerification_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ControlSeries" ADD CONSTRAINT "ControlSeries_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "EquipmentCatalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ControlPoint" ADD CONSTRAINT "ControlPoint_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "ControlSeries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "MethodVerification" ADD CONSTRAINT "MethodVerification_methodTemplateId_fkey" FOREIGN KEY ("methodTemplateId") REFERENCES "FormulaTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "MethodVerification" ADD CONSTRAINT "MethodVerification_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
