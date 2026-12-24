import { VerificationPayload } from "../types/platform";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

export async function calculateGumApi(payload: unknown) {
  const res = await fetch(`${API_URL}/calc/gum`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || "GUM hisoblash xatosi");
  return json.data;
}

export async function calculateVerificationApi(payload: VerificationPayload) {
  const res = await fetch(`${API_URL}/calc/verification`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || "Verifikatsiya xatosi");
  return json.data;
}

export async function listProtocolsApi() {
  const res = await fetch(`${API_URL}/protocols`);
  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || "Bayonnomalarni yuklashda xato");
  return json.data;
}

export async function saveProtocolApi(payload: unknown) {
  const res = await fetch(`${API_URL}/protocols`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || "Saqlashda xato");
  return json.data;
}
