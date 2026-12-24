import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest, logAudit, requireAuth, requireRoles } from "../middleware/auth";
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
  role: z.enum(["ENGINEER", "VIEWER"]).optional(),
});

router.post("/login", async (req, res) => {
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
        role: parsed.role || "ENGINEER",
      },
    });
    const token = signToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      category: user.category,
    });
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

export default router;
