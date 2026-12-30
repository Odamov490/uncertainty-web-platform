import type {
  CorrelationPair,
  EquipmentItem,
  Executor,
  GumCalculationResult,
  UncertaintyMode,
  VariableMetaInput,
} from "@shared/index";

export type {
  CorrelationPair,
  EquipmentItem,
  Executor,
  GumCalculationResult,
  UncertaintyMode,
  VariableMetaInput,
};

export type Role = "ADMIN" | "METROLOGIST" | "EXECUTOR" | "ENGINEER" | "REVIEWER" | "VIEWER";
export type ProtocolStatus = "DRAFT" | "REVIEW" | "APPROVED" | "ARCHIVED" | "CANCELLED";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  category: string;
  role: Role;
  isPlatformAdmin: boolean;
  laboratory: {
    id: string;
    code: string;
    name: string;
    accreditationNo: string;
    status: "ACTIVE" | "SUSPENDED";
    calcMode: "legacy" | "gum";
    coverageMethod: "student_t" | "table_g1";
    coverageDistribution: "normal" | "rectangular";
    coverageProbability: number;
  };
}

export type EquipmentStatus = "ACTIVE" | "EXPIRED" | "BLOCKED" | "RETIRED";

export interface EquipmentCatalogItem {
  id: string;
  code: string | null;
  param: string;
  name: string;
  range: string;
  unit: string;
  error: string;
  mode: UncertaintyMode;
  serialNumber: string;
  type: string;
  certificateNo: string;
  calibratedAt: string | null;
  validUntil: string | null;
  verificationIntervalDays: number;
  lastVerifiedAt: string | null;
  nextVerificationDue: string | null;
  status: EquipmentStatus;
  notes: string;
  isActive: boolean;
}

export interface FormulaTemplateItem {
  id: string;
  key: string;
  name: string;
  description: string;
  normStd: string;
  methodStd: string;
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  variables: string[];
  defaultMeta: Record<string, VariableMetaInput>;
  defaultEquipment: EquipmentItem[];
  defaultRows: Array<Record<string, string>>;
  defaultCorrelations: CorrelationPair[];
  normMin: string;
  normMax: string;
  isSystem: boolean;
  verificationStatus: "NOT_VERIFIED" | "VERIFIED" | "EXPIRED";
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  details: Record<string, any>;
  createdAt: string;
  user: { id: string; fullName: string; role: Role } | null;
}

export interface ProtocolSummary {
  id: string;
  code: string;
  date: string;
  product: string;
  normStd: string;
  methodStd: string;
  status: ProtocolStatus;
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  measurementCount: number;
  lastResult: GumCalculationResult | null;
  createdBy: { id: string; fullName: string; email: string; role: Role } | null;
  executors: Executor[];
  createdAt: string;
  updatedAt: string;
}

export interface ProtocolFull {
  id: string;
  code: string;
  date: string;
  product: string;
  normStd: string;
  methodStd: string;
  status: ProtocolStatus;
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  variables: string[];
  meta: Record<string, VariableMetaInput>;
  equipment: EquipmentItem[];
  correlations: CorrelationPair[];
  rows: Array<Record<string, string>>;
  executors: Array<Executor & { id?: string; rank?: number }>;
  normMin: string;
  normMax: string;
  precisionMode: string;
  calcMode?: string;
  coverageProbability: number;
  coverageMethod: "student_t" | "table_g1";
  coverageDistribution: "normal" | "rectangular";
  version: number;
  revisions: Array<{ id: string; version: number; reason: string; createdAt: string }>;
  verifyToken?: string | null;
  lastResult: GumCalculationResult | null;
  createdBy: { id: string; fullName: string; email: string; role: Role } | null;
  updatedBy: { id: string; fullName: string; email: string; role: Role } | null;
  reviewedBy: { id: string; fullName: string; email: string; role: Role } | null;
  approvedAt: string | null;
  auditLogs: AuditLogItem[];
  createdAt: string;
  updatedAt: string;
}

export interface VariableMeta {
  unit: string;
  U: string;
  k: string;
  mode: UncertaintyMode;
}

export interface VerificationPayload {
  method: {
    methodName: string;
    standardRef: string;
    unit: string;
    referenceValue: number;
    referenceUncertainty: number;
    replicateMeasurements: number[];
    maxAllowedBias: number;
    maxAllowedRsdPct: number;
    maxAllowedEn: number;
    blankMeasurements: number[];
    calibrationPoints: Array<{ x: number; y: number }>;
  };
  instrument: {
    instrumentName: string;
    serialNumber: string;
    unit: string;
    nominalValue: number;
    indicatedMeasurements: number[];
    referenceValue: number;
    referenceExpandedU: number;
    referenceK: number;
    resolution: number;
    maxPermissibleError: number;
    requiredTurMin: number;
  };
}
