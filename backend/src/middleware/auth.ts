import { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { JwtPayload, RoleType, verifyToken } from "../utils/auth";

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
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

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    const payload = verifyToken(token);
    if (payload) req.user = payload;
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
        error: `Ushbu amal uchun ruxsat yetarli emas (${roles.join(", ")})`,
      });
    }
    next();
  };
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
