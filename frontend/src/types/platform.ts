export interface Executor {
  cat: string;
  name: string;
}

export interface EquipmentItem {
  param: string;
  name: string;
  range: string;
  unit: string;
  error: string;
  mode: "abs" | "pct";
}

export interface VariableMeta {
  unit: string;
  U: string;
  k: string;
  mode: "abs" | "pct";
}

export interface CorrelationPair {
  v1: string;
  v2: string;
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
