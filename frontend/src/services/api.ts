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

export async function changeProtocolStatusApi(id: string, status: ProtocolStatus) {
  const res = await fetch(`${API_URL}/protocols/${id}/status`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ status }),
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

export async function deleteTemplateApi(id: string) {
  const res = await fetch(`${API_URL}/templates/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseApiResponse(res, "Shablon o‘chirishda xato");
}
