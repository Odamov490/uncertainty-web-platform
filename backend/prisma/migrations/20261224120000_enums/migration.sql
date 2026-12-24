-- Add new enum values safely (separate migration required by PostgreSQL)
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'METROLOGIST';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'EXECUTOR';
ALTER TYPE "ProtocolStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- Create new enums for verification module
DO $$ BEGIN
    CREATE TYPE "EquipmentStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'BLOCKED', 'RETIRED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "MethodVerificationStatus" AS ENUM ('NOT_VERIFIED', 'VERIFIED', 'EXPIRED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "EquipmentVerificationType" AS ENUM ('MULTIPOINT', 'CONTROL_CHECK', 'COMPARISON');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "EquipmentConclusion" AS ENUM ('YAROQLI', 'YAROQSIZ', 'SHARTLI');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "MethodConclusion" AS ENUM ('MUVOFIQ', 'MUVOFIQ_EMAS', 'SHARTLI');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
