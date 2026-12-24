import { VerificationPayload } from "../types/platform";

const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

async function parseApiResponse(res: Response, fallbackError: string) {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(`${fallbackError} (HTTP ${res.status})`);
  }
  const json = await res.json();
  if (!res.ok || !json.ok) {
    throw new Error(json.error || fallbackError);
  }
  return json.data;
}

export async function calculateGumApi(payload: unknown) {
  const res = await fetch(`${API_URL}/calc/gum`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res, "GUM hisoblash xatosi");
}

export async function calculateVerificationApi(payload: VerificationPayload) {
  const res = await fetch(`${API_URL}/calc/verification`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res, "Verifikatsiya xatosi");
}

export async function listProtocolsApi() {
  const res = await fetch(`${API_URL}/protocols`);
  return parseApiResponse(res, "Bayonnomalarni yuklashda xato");
}

export async function saveProtocolApi(payload: unknown) {
  const res = await fetch(`${API_URL}/protocols`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res, "Saqlashda xato");
}
