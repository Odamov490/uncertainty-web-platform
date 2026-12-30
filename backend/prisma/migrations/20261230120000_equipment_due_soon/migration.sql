-- New enum value lives in its own migration: PostgreSQL cannot use it in the transaction that adds it.
ALTER TYPE "EquipmentStatus" ADD VALUE IF NOT EXISTS 'DUE_SOON';
