/** Defaults for settings every laboratory can edit; used until the laboratory saves its own. */

export interface ConfirmationType {
  code: string;
  name: string;
  intervalDays: number;
  requiresCertificate: boolean;
}

export interface DocumentForm {
  formCode: string;
  version: string;
  date: string;
}

export const DOCUMENT_KINDS = {
  PROTOCOL: "Noaniqlik bayonnomasi",
  EQUIPMENT_VERIFICATION: "Qurilma verifikatsiyasi bayonnomasi",
  METHOD_VERIFICATION: "Metod verifikatsiyasi hisoboti",
  EQUIPMENT_PASSPORT: "Uskuna pasporti",
  NONCONFORMITY: "Nomuvofiqlik hisoboti",
  SOFTWARE_VALIDATION: "Dasturiy ta’minot validatsiyasi",
  REPORT: "Hisobot va jurnallar",
} as const;
export type DocumentKind = keyof typeof DOCUMENT_KINDS;

export interface LaboratorySettings {
  confirmationTypes: ConfirmationType[];
  reminderDays: number[];
  documentForms: Partial<Record<DocumentKind, DocumentForm>>;
  /** Days a method verification stays valid; 0 = no limit. */
  methodVerificationDays: number;
}

// Intervals are placeholders for the metrologist to set, not normative values.
export const DEFAULT_SETTINGS: LaboratorySettings = {
  confirmationTypes: [
    { code: "KALIBRLASH", name: "Kalibrlash", intervalDays: 365, requiresCertificate: true },
    { code: "DAVLAT_QIYOSLASH", name: "Davlat qiyoslash", intervalDays: 365, requiresCertificate: true },
    { code: "ATTESTATSIYA", name: "Attestatsiya", intervalDays: 365, requiresCertificate: true },
    { code: "ICHKI_VERIFIKATSIYA", name: "Ichki verifikatsiya", intervalDays: 365, requiresCertificate: false },
  ],
  reminderDays: [30, 7],
  documentForms: {},
  methodVerificationDays: 0,
};
