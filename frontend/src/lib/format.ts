import { fmt, parseNum } from "@shared/index";

/** Fixed number of decimals with a comma: 38,0235 */
export const num = (x: number | null | undefined, decimals = 4): string =>
  x === null || x === undefined || Number.isNaN(x) ? "—" : Number.isFinite(x) ? fmt(x, decimals).replace(".", ",") : "∞";

/** Shortest form with a comma: 0,36 */
export const plain = (x: number | string | null | undefined): string => (x === null || x === undefined ? "" : String(x).replace(".", ","));

/** "0,36" → 0.36; empty or not a number → null */
export const toNumber = (s: string | null | undefined): number | null => {
  const n = parseNum(s ?? "");
  return Number.isFinite(n) ? n : null;
};

/** 30.12.2026 */
export const date = (d: string | Date | null | undefined): string => {
  if (!d) return "—";
  const iso = typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join(".") : String(d);
};

export const dateTime = (d: string | Date | null | undefined): string => {
  if (!d) return "—";
  const x = new Date(d);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(x.getDate())}.${p(x.getMonth() + 1)}.${x.getFullYear()} ${p(x.getHours())}:${p(x.getMinutes())}`;
};

/** Value for <input type="date"> */
export const isoDate = (d: string | Date | null | undefined): string => (d ? new Date(d).toISOString().slice(0, 10) : "");
export const today = (): string => new Date().toLocaleDateString("sv-SE");
export const nowLocal = (): string => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
