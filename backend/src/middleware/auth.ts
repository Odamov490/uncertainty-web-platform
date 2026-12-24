import { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { JwtPayload, RoleType, verifyToken } from "../utils/auth";

export interface AuthRequest extends Request {
  user?: JwtPayload;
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
  const queryToken = req.query?.token;
  if (typeof queryToken === "string" && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ ok: false, error: "Avtorizatsiya talab qilinadi" });
  }
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ ok: false, error: "Token yaroqsiz yoki muddati tugagan" });
  }
  req.user = payload;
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

// Simple in-memory sliding-window rate limiter for login
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function loginRateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 20;
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (entry.count >= maxAttempts) {
    return res.status(429).json({
      ok: false,
      error: "Juda ko‘p urinish. 15 daqiqadan keyin qayta urinib ko‘ring.",
    });
  }
  entry.count++;
  next();
}

export async function logAudit(params: {
  protocolId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: unknown;
}) {
  try {
    await prisma.auditLog.create({
      data: {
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
