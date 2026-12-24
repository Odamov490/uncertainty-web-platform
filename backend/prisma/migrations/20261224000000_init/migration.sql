-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'ENGINEER', 'REVIEWER', 'VIEWER');

-- CreateEnum
CREATE TYPE "ProtocolStatus" AS ENUM ('DRAFT', 'REVIEW', 'APPROVED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Yetakchi mutaxassis',
    "role" "Role" NOT NULL DEFAULT 'ENGINEER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentCatalog" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "param" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "range" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "error" TEXT NOT NULL DEFAULT '0',
    "mode" TEXT NOT NULL DEFAULT 'abs',
    "serialNumber" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EquipmentCatalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormulaTemplate" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "normStd" TEXT NOT NULL DEFAULT '',
    "methodStd" TEXT NOT NULL DEFAULT '',
    "resultSymbol" TEXT NOT NULL DEFAULT 'X',
    "resultUnit" TEXT NOT NULL DEFAULT '',
    "formula" TEXT NOT NULL,
    "variablesJson" TEXT NOT NULL,
    "defaultMetaJson" TEXT NOT NULL DEFAULT '{}',
    "defaultEquipmentJson" TEXT NOT NULL DEFAULT '[]',
    "defaultRowsJson" TEXT NOT NULL DEFAULT '[]',
    "defaultCorrelationsJson" TEXT NOT NULL DEFAULT '[]',
    "normMin" TEXT NOT NULL DEFAULT '',
    "normMax" TEXT NOT NULL DEFAULT '',
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormulaTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Protocol" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "product" TEXT NOT NULL DEFAULT '',
    "normStd" TEXT NOT NULL DEFAULT '',
    "methodStd" TEXT NOT NULL DEFAULT '',
    "status" "ProtocolStatus" NOT NULL DEFAULT 'DRAFT',
    "resultSymbol" TEXT NOT NULL DEFAULT 'X',
    "resultUnit" TEXT NOT NULL DEFAULT 'kPa',
    "formula" TEXT NOT NULL DEFAULT 'F*1000/(l*b)',
    "variablesJson" TEXT NOT NULL DEFAULT '["F","l","b"]',
    "metaJson" TEXT NOT NULL DEFAULT '{}',
    "equipmentJson" TEXT NOT NULL DEFAULT '[]',
    "correlationsJson" TEXT NOT NULL DEFAULT '[]',
    "normMin" TEXT NOT NULL DEFAULT '',
    "normMax" TEXT NOT NULL DEFAULT '',
    "precisionMode" TEXT NOT NULL DEFAULT 'auto',
    "verificationJson" TEXT,
    "lastResultJson" TEXT,
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "createdById" TEXT,
    "updatedById" TEXT,
    "reviewedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Protocol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProtocolMeasurement" (
    "id" TEXT NOT NULL,
    "protocolId" TEXT NOT NULL,
    "rowIndex" INTEGER NOT NULL,
    "valuesJson" TEXT NOT NULL,

    CONSTRAINT "ProtocolMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProtocolExecutor" (
    "id" TEXT NOT NULL,
    "protocolId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL DEFAULT 99,
    "signedAt" TIMESTAMP(3),

    CONSTRAINT "ProtocolExecutor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "protocolId" TEXT,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "detailsJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentCatalog_code_key" ON "EquipmentCatalog"("code");

-- CreateIndex
CREATE UNIQUE INDEX "FormulaTemplate_key_key" ON "FormulaTemplate"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Protocol_code_key" ON "Protocol"("code");

-- CreateIndex
CREATE INDEX "Protocol_status_idx" ON "Protocol"("status");

-- CreateIndex
CREATE INDEX "Protocol_date_idx" ON "Protocol"("date");

-- CreateIndex
CREATE INDEX "Protocol_createdById_idx" ON "Protocol"("createdById");

-- CreateIndex
CREATE INDEX "ProtocolMeasurement_protocolId_idx" ON "ProtocolMeasurement"("protocolId");

-- CreateIndex
CREATE UNIQUE INDEX "ProtocolMeasurement_protocolId_rowIndex_key" ON "ProtocolMeasurement"("protocolId", "rowIndex");

-- CreateIndex
CREATE INDEX "ProtocolExecutor_protocolId_idx" ON "ProtocolExecutor"("protocolId");

-- CreateIndex
CREATE INDEX "AuditLog_protocolId_idx" ON "AuditLog"("protocolId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "Protocol" ADD CONSTRAINT "Protocol_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Protocol" ADD CONSTRAINT "Protocol_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Protocol" ADD CONSTRAINT "Protocol_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtocolMeasurement" ADD CONSTRAINT "ProtocolMeasurement_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "Protocol"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtocolExecutor" ADD CONSTRAINT "ProtocolExecutor_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "Protocol"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "Protocol"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
