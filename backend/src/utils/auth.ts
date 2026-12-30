import crypto from "node:crypto";

export type RoleType =
  | "ADMIN"
  | "METROLOGIST"
  | "EXECUTOR"
  | "ENGINEER"
  | "REVIEWER"
  | "VIEWER";

export interface JwtPayload {
  sub: string;
  email: string;
  fullName: string;
  role: RoleType;
  category: string;
  iat: number;
  exp: number;
}

const JWT_SECRET = process.env.JWT_SECRET || "";
if (JWT_SECRET.length < 16 || JWT_SECRET.startsWith("change-me")) {
  throw new Error("JWT_SECRET .env faylida kamida 16 belgili tasodifiy qiymat bo‘lishi kerak (namunadagi qiymat qabul qilinmaydi)");
}
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function isAdmin(role?: string) {
  return role === "ADMIN";
}

export function canReview(role?: string) {
  return role === "ADMIN" || role === "METROLOGIST" || role === "REVIEWER";
}

export function canWrite(role?: string) {
  return (
    role === "ADMIN" ||
    role === "METROLOGIST" ||
    role === "EXECUTOR" ||
    role === "ENGINEER" ||
    role === "REVIEWER"
  );
}

export function makeVerifyToken(): string {
  return "vt_" + crypto.randomBytes(12).toString("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  let padded = input.replace(/-/g, "+").replace(/_/g, "/");
  while (padded.length % 4 !== 0) padded += "=";
  return Buffer.from(padded, "base64").toString("utf8");
}

export function signToken(user: {
  id: string;
  email: string;
  fullName: string;
  role: RoleType;
  category: string;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    category: user.category,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${base64UrlEncode(sig)}`;
}

export function verifyToken(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest()
  );
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(body)) as JwtPayload;
    if (!payload.sub || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
