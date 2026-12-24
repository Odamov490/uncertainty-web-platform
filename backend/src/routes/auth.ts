import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import {
  AuthRequest,
  logAudit,
  loginRateLimit,
  requireAuth,
  requireRoles,
} from "../middleware/auth";
import { hashPassword, signToken, verifyPassword } from "../utils/auth";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2),
  category: z.string().default("Yetakchi mutaxassis"),
  role: z.enum(["EXECUTOR", "ENGINEER", "VIEWER"]).optional(),
});

const userCreateSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2),
  category: z.string().default("Yetakchi mutaxassis"),
  role: z.enum(["ADMIN", "METROLOGIST", "EXECUTOR", "ENGINEER", "REVIEWER", "VIEWER"]).default("EXECUTOR"),
});

function setAuthCookie(res: any, token: string) {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("slm_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

router.post("/login", loginRateLimit, async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ ok: false, error: "Email yoki parol noto‘g‘ri" });
    }
    const token = signToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      category: user.category,
    });
    setAuthCookie(res, token);
    await logAudit({
      userId: user.id,
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
    });
    res.json({
      ok: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          category: user.category,
          role: user.role,
        },
      },
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Kirish xatosi" });
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie("slm_token", { path: "/" });
  res.json({ ok: true });
});

router.post("/register", async (req, res) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const email = parsed.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ ok: false, error: "Bu email allaqachon ro‘yxatdan o‘tgan" });
    }
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: hashPassword(parsed.password),
        fullName: parsed.fullName.trim(),
        category: parsed.category,
        role: parsed.role || "EXECUTOR",
      },
    });
    const token = signToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      category: user.category,
    });
    setAuthCookie(res, token);
    await logAudit({
      userId: user.id,
      action: "REGISTER",
      entityType: "User",
      entityId: user.id,
    });
    res.status(201).json({
      ok: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          category: user.category,
          role: user.role,
        },
      },
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Ro‘yxatdan o‘tish xatosi" });
  }
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.sub },
    select: { id: true, email: true, fullName: true, category: true, role: true, isActive: true },
  });
  if (!user) return res.status(404).json({ ok: false, error: "Foydalanuvchi topilmadi" });
  res.json({ ok: true, data: user });
});

router.get("/users", requireAuth, requireRoles("ADMIN"), async (_req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, fullName: true, category: true, role: true, isActive: true, createdAt: true },
  });
  res.json({ ok: true, data: users });
});

router.post("/users", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  try {
    const parsed = userCreateSchema.parse(req.body);
    const created = await prisma.user.create({
      data: {
        email: parsed.email.toLowerCase().trim(),
        passwordHash: hashPassword(parsed.password),
        fullName: parsed.fullName.trim(),
        category: parsed.category,
        role: parsed.role,
      },
      select: { id: true, email: true, fullName: true, category: true, role: true, isActive: true, createdAt: true },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "User",
      entityId: created.id,
      details: { email: created.email, role: created.role },
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Foydalanuvchi yaratishda xato" });
  }
});

router.patch("/users/:id", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const parsed = z
      .object({
        fullName: z.string().min(2).optional(),
        category: z.string().optional(),
        role: z.enum(["ADMIN", "METROLOGIST", "EXECUTOR", "ENGINEER", "REVIEWER", "VIEWER"]).optional(),
        isActive: z.boolean().optional(),
        password: z.string().min(6).optional(),
      })
      .parse(req.body);
    const updated = await prisma.user.update({
      where: { id },
      data: {
        fullName: parsed.fullName,
        category: parsed.category,
        role: parsed.role,
        isActive: parsed.isActive,
        passwordHash: parsed.password ? hashPassword(parsed.password) : undefined,
      },
      select: { id: true, email: true, fullName: true, category: true, role: true, isActive: true, createdAt: true },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "User",
      entityId: id,
      details: { role: parsed.role, isActive: parsed.isActive },
    });
    res.json({ ok: true, data: updated });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yangilashda xato" });
  }
});

export default router;
