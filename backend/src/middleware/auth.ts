import { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { RoleType, canWrite, verifyToken } from "../utils/auth";

export interface SessionUser {
  sub: string;
  email: string;
  fullName: string;
  role: RoleType;
  category: string;
  laboratoryId: string;
  isPlatformAdmin: boolean;
}

export interface AuthRequest extends Request {
  user?: SessionUser;
}

/** Laboratory of the signed-in user; every tenant query must be scoped by it. */
export function labOf(req: AuthRequest): string {
  if (!req.user) throw new Error("Avtorizatsiya talab qilinadi");
  return req.user.laboratoryId;
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.slm_token) return cookies.slm_token;
  return null;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ ok: false, error: "Avtorizatsiya talab qilinadi" });
  }
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ ok: false, error: "Token yaroqsiz yoki muddati tugagan" });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { laboratory: { select: { status: true } } },
    });
    if (!user || !user.isActive) {
      return res.status(401).json({ ok: false, error: "Hisob faol emas" });
    }
    if (user.laboratory.status === "SUSPENDED" && !user.isPlatformAdmin) {
      return res.status(403).json({ ok: false, error: "Laboratoriya kabineti vaqtincha to‘xtatilgan" });
    }
    req.user = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      category: user.category,
      laboratoryId: user.laboratoryId,
      isPlatformAdmin: user.isPlatformAdmin,
    };
    next();
  } catch (err) {
    console.error("Auth lookup failed:", err);
    res.status(500).json({ ok: false, error: "Server xatosi" });
  }
}

export function requireWrite(req: AuthRequest, res: Response, next: NextFunction) {
  if (!canWrite(req.user?.role)) {
    return res.status(403).json({ ok: false, error: "Ushbu amal uchun ruxsat yetarli emas" });
  }
  next();
}

export function requirePlatformAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user?.isPlatformAdmin) {
    return res.status(403).json({ ok: false, error: "Faqat platforma administratori uchun" });
  }
  next();
}

export function requireRoles(...roles: RoleType[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Avtorizatsiya talab qilinadi" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        ok: false,
        error: `Ushbu amal uchun ruxsat yetarli emas`,
      });
    }
    next();
  };
}

/** In-memory limiter; `key` decides who shares a counter. */
export function rateLimit(maxAttempts: number, windowMs = 15 * 60 * 1000, key: (req: Request) => string = () => "") {
  const attempts = new Map<string, { count: number; resetAt: number }>();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of attempts) if (v.resetAt < now) attempts.delete(k);
  }, windowMs).unref();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = `${req.ip || req.socket.remoteAddress || "unknown"}|${key(req)}`;
    const now = Date.now();
    const entry = attempts.get(ip);
    if (!entry || entry.resetAt < now) {
      attempts.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxAttempts) {
      return res.status(429).json({
        ok: false,
        error: windowMs > 60000 ? "Juda ko‘p urinish. 15 daqiqadan keyin qayta urinib ko‘ring." : "So‘rovlar juda ko‘p. Bir daqiqadan keyin qayta urinib ko‘ring.",
      });
    }
    entry.count++;
    next();
  };
}

export const loginRateLimit = [
  rateLimit(10, undefined, (req) => String(req.body?.email ?? "").trim().toLowerCase()),
  rateLimit(60),
];
export const registerRateLimit = rateLimit(10);

export async function logAudit(params: {
  protocolId?: string | null;
  userId?: string | null;
  laboratoryId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: unknown;
}) {
  try {
    const laboratoryId =
      params.laboratoryId ??
      (params.userId
        ? (await prisma.user.findUnique({ where: { id: params.userId }, select: { laboratoryId: true } }))
            ?.laboratoryId
        : null);
    await prisma.auditLog.create({
      data: {
        laboratoryId: laboratoryId ?? null,
        protocolId: params.protocolId ?? null,
        userId: params.userId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        detailsJson: JSON.stringify(params.details ?? {}),
      },
    });
  } catch (err) {
    console.error("AuditLog write failed:", err);
  }
}
