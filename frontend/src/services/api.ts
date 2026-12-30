import type {
  AuthUser,
  EquipmentCatalogItem,
  FormulaTemplateItem,
  ProtocolFull,
  ProtocolStatus,
  ProtocolSummary,
  VerificationPayload,
} from "../types/platform";

const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
const TOKEN_KEY = "uncertainty_auth_token";

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getStoredToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function parseApiResponse<T = any>(res: Response, fallbackError: string): Promise<T> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(`${fallbackError} (HTTP ${res.status})`);
  }
  const json = await res.json();
  if (!res.ok || !json.ok) {
    throw new Error(json.error || fallbackError);
  }
  return json.data as T;
}

// Auth
export async function loginApi(email: string, password: string) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return parseApiResponse<{ token: string; user: AuthUser }>(res, "Kirish xatosi");
}

export async function registerApi(payload: {
  laboratoryName: string;
  laboratoryCode: string;
  accreditationNo: string;
  email: string;
  password: string;
  fullName: string;
  category: string;
}) {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse<{ token: string; user: AuthUser }>(res, "Ro‘yxatdan o‘tish xatosi");
}

export async function meApi() {
  const res = await fetch(`${API_URL}/auth/me`, { headers: authHeaders() });
  return parseApiResponse<AuthUser>(res, "Profilni yuklashda xato");
}

// Calculations
export async function calculateGumApi(payload: unknown) {
  const res = await fetch(`${API_URL}/calc/gum`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res, "GUM hisoblash xatosi");
}

export async function calculateVerificationApi(payload: VerificationPayload) {
  const res = await fetch(`${API_URL}/calc/verification`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res, "Verifikatsiya xatosi");
}

// Protocols
export async function listProtocolsApi(params?: { status?: string; search?: string; mine?: boolean }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  if (params?.mine) qs.set("mine", "1");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const res = await fetch(`${API_URL}/protocols${suffix}`, { headers: authHeaders() });
  return parseApiResponse<ProtocolSummary[]>(res, "Bayonnomalarni yuklashda xato");
}

export async function getProtocolApi(id: string) {
  const res = await fetch(`${API_URL}/protocols/${id}`, { headers: authHeaders() });
  return parseApiResponse<ProtocolFull>(res, "Bayonnomani yuklashda xato");
}

export async function createProtocolApi(payload: unknown) {
  const res = await fetch(`${API_URL}/protocols`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<ProtocolFull>(res, "Bayonnoma yaratishda xato");
}

export async function updateProtocolApi(id: string, payload: unknown) {
  const res = await fetch(`${API_URL}/protocols/${id}`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<ProtocolFull>(res, "Saqlashda xato");
}

export async function duplicateProtocolApi(id: string) {
  const res = await fetch(`${API_URL}/protocols/${id}/duplicate`, {
    method: "POST",
    headers: authHeaders(),
  });
  return parseApiResponse<ProtocolFull>(res, "Nusxalashda xato");
}

export async function changeProtocolStatusApi(id: string, status: ProtocolStatus, reason = "") {
  const res = await fetch(`${API_URL}/protocols/${id}/status`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ status, reason }),
  });
  return parseApiResponse<ProtocolFull>(res, "Holatni o‘zgartirishda xato");
}

export async function deleteProtocolApi(id: string) {
  const res = await fetch(`${API_URL}/protocols/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseApiResponse(res, "O‘chirishda xato");
}

export async function downloadProtocolPdfApi(id: string, code: string) {
  const res = await fetch(`${API_URL}/protocols/${id}/pdf`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`PDF yuklab olishda xato (HTTP ${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Bayonnoma_${code.replace(/[^\w\-]+/g, "_")}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Equipment Catalog
export async function listEquipmentApi() {
  const res = await fetch(`${API_URL}/equipment`, { headers: authHeaders() });
  return parseApiResponse<EquipmentCatalogItem[]>(res, "Uskunalarni yuklashda xato");
}

export async function createEquipmentApi(payload: Partial<EquipmentCatalogItem>) {
  const res = await fetch(`${API_URL}/equipment`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<EquipmentCatalogItem>(res, "Uskuna qo‘shishda xato");
}

export async function updateEquipmentApi(id: string, payload: Partial<EquipmentCatalogItem>) {
  const res = await fetch(`${API_URL}/equipment/${id}`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<EquipmentCatalogItem>(res, "Uskuna yangilashda xato");
}

export async function deleteEquipmentApi(id: string) {
  const res = await fetch(`${API_URL}/equipment/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseApiResponse(res, "Uskuna o‘chirishda xato");
}

// Formula Templates
export async function listTemplatesApi() {
  const res = await fetch(`${API_URL}/templates`, { headers: authHeaders() });
  return parseApiResponse<FormulaTemplateItem[]>(res, "Shablonlarni yuklashda xato");
}

export async function createTemplateApi(payload: Partial<FormulaTemplateItem>) {
  const res = await fetch(`${API_URL}/templates`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<FormulaTemplateItem>(res, "Shablon qo‘shishda xato");
}

export async function updateTemplateApi(id: string, payload: Partial<FormulaTemplateItem>) {
  const res = await fetch(`${API_URL}/templates/${id}`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<FormulaTemplateItem>(res, "Shablon yangilashda xato");
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}, fallbackError = "So‘rov xatosi"): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...authHeaders(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  return parseApiResponse<T>(res, fallbackError);
}

export async function logoutApi() {
  await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
}

export async function updateMeApi(payload: {
  fullName?: string;
  category?: string;
  currentPassword?: string;
  newPassword?: string;
}) {
  return apiFetch<AuthUser>("/auth/me", { method: "PATCH", body: JSON.stringify(payload) }, "Saqlashda xato");
}

// Laboratory cabinet
export async function getLaboratoryApi() {
  return apiFetch("/laboratory", {}, "Laboratoriya ma’lumotlarini yuklashda xato");
}

export async function updateLaboratoryApi(payload: any) {
  return apiFetch("/laboratory", { method: "PUT", body: JSON.stringify(payload) }, "Saqlashda xato");
}

export async function listPlatformLaboratoriesApi() {
  return apiFetch<any[]>("/platform/laboratories", {}, "Laboratoriyalarni yuklashda xato");
}

export async function setLaboratoryStatusApi(id: string, status: "ACTIVE" | "SUSPENDED") {
  return apiFetch(`/platform/laboratories/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
}

// Proficiency testing
export async function listProficiencyApi() {
  return apiFetch<any[]>("/proficiency", {}, "Malaka sinovlarini yuklashda xato");
}

export async function createProficiencyApi(payload: any) {
  return apiFetch("/proficiency", { method: "POST", body: JSON.stringify(payload) }, "Saqlashda xato");
}

export async function updateProficiencyApi(id: string, correctiveAction: string) {
  return apiFetch(`/proficiency/${id}`, { method: "PATCH", body: JSON.stringify({ correctiveAction }) });
}

export async function getEquipmentApi(id: string) {
  return apiFetch(`/equipment/${id}`, {}, "Uskunani yuklashda xato");
}

// Dashboard & Admin
export async function getDashboardApi() {
  return apiFetch("/dashboard", {}, "Bosh sahifa ma’lumotlarini yuklashda xato");
}

export async function listAuditApi() {
  return apiFetch<any[]>("/audit", {}, "Audit jurnalini yuklashda xato");
}

export async function listUsersApi() {
  return apiFetch<any[]>("/auth/users", {}, "Foydalanuvchilarni yuklashda xato");
}

export async function createUserApi(payload: any) {
  return apiFetch("/auth/users", { method: "POST", body: JSON.stringify(payload) }, "Foydalanuvchi yaratishda xato");
}

export async function updateUserApi(id: string, payload: any) {
  return apiFetch(`/auth/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) }, "Yangilashda xato");
}

// Public QR verify
export async function publicVerifyApi(token: string) {
  return apiFetch(`/verify/${encodeURIComponent(token)}`, {}, "Hujjat topilmadi");
}

// Equipment Verifications
export async function listEqVerificationsApi(equipmentId?: string) {
  const qs = equipmentId ? `?equipmentId=${encodeURIComponent(equipmentId)}` : "";
  return apiFetch<any[]>(`/verifications/equipment${qs}`, {}, "Qurilma verifikatsiyalarini yuklashda xato");
}

export async function getEqVerificationApi(id: string) {
  return apiFetch(`/verifications/equipment/${id}`, {}, "Yuklashda xato");
}

export async function updateEqVerificationApi(id: string, payload: any) {
  return apiFetch(`/verifications/equipment/${id}`, { method: "PUT", body: JSON.stringify(payload) }, "Saqlashda xato");
}

export async function createEqVerificationApi(payload: any) {
  return apiFetch("/verifications/equipment", { method: "POST", body: JSON.stringify(payload) }, "Yaratishda xato");
}

export async function eqVerificationActionApi(id: string, action: "submit" | "approve" | "reject" | "duplicate") {
  return apiFetch(`/verifications/equipment/${id}/${action}`, { method: "POST" }, "Amalni bajarishda xato");
}

// Method Verifications
export async function listMeVerificationsApi() {
  return apiFetch<any[]>("/verifications/method", {}, "Metod verifikatsiyalarini yuklashda xato");
}

export async function getMeVerificationApi(id: string) {
  return apiFetch(`/verifications/method/${id}`, {}, "Yuklashda xato");
}

export async function updateMeVerificationApi(id: string, payload: any) {
  return apiFetch(`/verifications/method/${id}`, { method: "PUT", body: JSON.stringify(payload) }, "Saqlashda xato");
}

export async function createMeVerificationApi(payload: any) {
  return apiFetch("/verifications/method", { method: "POST", body: JSON.stringify(payload) }, "Yaratishda xato");
}

export async function meVerificationActionApi(id: string, action: "submit" | "approve" | "reject" | "duplicate") {
  return apiFetch(`/verifications/method/${id}/${action}`, { method: "POST" }, "Amalni bajarishda xato");
}

// Control Series (Shewhart charts)
export async function listControlSeriesApi() {
  return apiFetch<any[]>("/control-series", {}, "Nazorat seriyalarini yuklashda xato");
}

export async function createControlSeriesApi(payload: any) {
  return apiFetch("/control-series", { method: "POST", body: JSON.stringify(payload) }, "Seriya yaratishda xato");
}

export async function addControlPointApi(seriesId: string, payload: { date?: string; value: number; note?: string }) {
  return apiFetch(`/control-series/${seriesId}/points`, { method: "POST", body: JSON.stringify(payload) }, "Nuqta qo‘shishda xato");
}

// Modular verification calc endpoints
export async function calcMultipointApi(payload: any) {
  return apiFetch("/calc/verification/multipoint", { method: "POST", body: JSON.stringify(payload) });
}
export async function calcComparisonApi(payload: any) {
  return apiFetch("/calc/verification/comparison", { method: "POST", body: JSON.stringify(payload) });
}
export async function calcRepeatabilityApi(payload: any) {
  return apiFetch("/calc/verification/repeatability", { method: "POST", body: JSON.stringify(payload) });
}
export async function calcIntermediateApi(payload: any) {
  return apiFetch("/calc/verification/intermediate-precision", { method: "POST", body: JSON.stringify(payload) });
}
export async function calcTruenessApi(payload: any) {
  return apiFetch("/calc/verification/trueness", { method: "POST", body: JSON.stringify(payload) });
}
export async function calcLinearityApi(payload: any) {
  return apiFetch("/calc/verification/linearity", { method: "POST", body: JSON.stringify(payload) });
}
export async function calcLodLoqApi(payload: any) {
  return apiFetch("/calc/verification/lod-loq", { method: "POST", body: JSON.stringify(payload) });
}
export async function calcValidationUncertaintyApi(payload: any) {
  return apiFetch("/calc/verification/validation-uncertainty", { method: "POST", body: JSON.stringify(payload) });
}

// Delete Template
export async function deleteTemplateApi(id: string) {
  const res = await fetch(`${API_URL}/templates/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseApiResponse(res, "Shablon o‘chirishda xato");
}
