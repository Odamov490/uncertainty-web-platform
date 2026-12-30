import { type Request, type Response, Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import {
  AuthRequest,
  labOf,
  logAudit,
  loginRateLimit,
  registerRateLimit,
  requireAuth,
  requireRoles,
} from "../middleware/auth";
import { hashPassword, signToken, verifyPassword } from "../utils/auth";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const newPassword = z.string().min(8, "Parol kamida 8 belgidan iborat bo‘lishi kerak");

const registerSchema = z.object({
  laboratoryName: z.string().trim().min(3, "Laboratoriya nomini kiriting"),
  laboratoryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,8}$/, "Qisqa kod 2–8 ta lotin harfi yoki raqamdan iborat bo‘lsin"),
  accreditationNo: z.string().trim().default(""),
  email: z.string().trim().toLowerCase().email("Email noto‘g‘ri"),
  password: newPassword,
  fullName: z.string().trim().min(2, "Ism-familiyani kiriting"),
  category: z.string().default("Laboratoriya mudiri"),
});

const errorText = (err: any, fallback: string) =>
  err?.issues?.[0]?.message || err?.message || fallback;

const sessionInclude = {
  laboratory: {
    select: {
      id: true,
      code: true,
      name: true,
      accreditationNo: true,
      status: true,
      calcMode: true,
      coverageMethod: true,
      coverageDistribution: true,
      coverageProbability: true,
    },
  },
} as const;

type SessionRow = Prisma.UserGetPayload<{ include: typeof sessionInclude }>;

const toSession = (u: SessionRow) => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  category: u.category,
  role: u.role,
  isPlatformAdmin: u.isPlatformAdmin,
  laboratory: u.laboratory,
});

const userCreateSchema = z.object({
  email: z.string().email(),
  password: newPassword,
  fullName: z.string().min(2),
  category: z.string().default("Yetakchi mutaxassis"),
  role: z.enum(["ADMIN", "METROLOGIST", "EXECUTOR", "ENGINEER", "REVIEWER", "VIEWER"]).default("EXECUTOR"),
});

function setAuthCookie(req: Request, res: Response, token: string) {
  res.cookie("slm_token", token, {
    httpOnly: true,
    sameSite: "lax",
    // Behind Cloudflare and nginx this follows X-Forwarded-Proto; plain http in the local network still works.
    secure: req.secure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

router.post("/login", ...loginRateLimit, async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() },
      include: sessionInclude,
    });
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ ok: false, error: "Email yoki parol noto‘g‘ri" });
    }
    if (user.laboratory.status === "SUSPENDED" && !user.isPlatformAdmin) {
      return res.status(403).json({ ok: false, error: "Laboratoriya kabineti vaqtincha to‘xtatilgan" });
    }
    const token = signToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      category: user.category,
    });
    setAuthCookie(req, res, token);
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
        user: toSession(user),
      },
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: errorText(err, "Kirish xatosi") });
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie("slm_token", { path: "/" });
  res.json({ ok: true });
});

/** Whether new laboratories may sign up themselves; ALLOW_REGISTRATION=false turns it off. */
const registrationOpen = () => process.env.ALLOW_REGISTRATION !== "false";
router.get("/options", (_req, res) => {
  res.json({ ok: true, data: { registration: registrationOpen() } });
});

router.post("/register", registerRateLimit, async (req, res) => {
  try {
    if (!registrationOpen()) return res.status(403).json({ ok: false, error: "Ochiq ro‘yxatdan o‘tish yopilgan. Administratorga murojaat qiling." });
    const p = registerSchema.parse(req.body);
    if (await prisma.user.findUnique({ where: { email: p.email } })) {
      return res.status(409).json({ ok: false, error: "Bu email allaqachon ro‘yxatdan o‘tgan" });
    }
    if (await prisma.laboratory.findUnique({ where: { code: p.laboratoryCode } })) {
      return res.status(409).json({ ok: false, error: "Bu laboratoriya kodi band, boshqasini tanlang" });
    }
    const user = await prisma.user.create({
      data: {
        email: p.email,
        passwordHash: hashPassword(p.password),
        fullName: p.fullName,
        category: p.category,
        role: "ADMIN",
        laboratory: {
          create: {
            code: p.laboratoryCode,
            name: p.laboratoryName,
            accreditationNo: p.accreditationNo,
            email: p.email,
            headName: p.category === "Laboratoriya mudiri" ? p.fullName : "",
          },
        },
      },
      include: sessionInclude,
    });
    const token = signToken(user);
    setAuthCookie(req, res, token);
    await logAudit({
      userId: user.id,
      action: "REGISTER",
      entityType: "Laboratory",
      entityId: user.laboratoryId,
    });
    res.status(201).json({ ok: true, data: { token, user: toSession(user) } });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: errorText(err, "Ro‘yxatdan o‘tish xatosi") });
  }
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.sub }, include: sessionInclude });
  if (!user) return res.status(404).json({ ok: false, error: "Foydalanuvchi topilmadi" });
  res.json({ ok: true, data: toSession(user) });
});

router.patch("/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    const p = z
      .object({
        fullName: z.string().trim().min(2).optional(),
        category: z.string().optional(),
        currentPassword: z.string().optional(),
        newPassword: newPassword.optional(),
      })
      .parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.sub } });
    if (p.newPassword && !verifyPassword(p.currentPassword || "", user.passwordHash)) {
      return res.status(400).json({ ok: false, error: "Joriy parol noto‘g‘ri" });
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: p.fullName,
        category: p.category,
        passwordHash: p.newPassword ? hashPassword(p.newPassword) : undefined,
      },
      include: sessionInclude,
    });
    await logAudit({
      userId: user.id,
      action: p.newPassword ? "CHANGE_PASSWORD" : "UPDATE",
      entityType: "User",
      entityId: user.id,
    });
    res.json({ ok: true, data: toSession(updated) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: errorText(err, "Saqlashda xato") });
  }
});

/** Names for selection lists; available to every signed-in user of the laboratory. */
router.get("/people", requireAuth, async (req: AuthRequest, res) => {
  const people = await prisma.user.findMany({
    where: { laboratoryId: labOf(req), isActive: true },
    orderBy: { fullName: "asc" },
    select: { id: true, fullName: true, category: true, role: true },
  });
  res.json({ ok: true, data: people });
});

router.get("/users", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  const users = await prisma.user.findMany({
    where: { laboratoryId: labOf(req) },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, fullName: true, category: true, role: true, isActive: true, createdAt: true },
  });
  res.json({ ok: true, data: users });
});

router.post("/users", requireAuth, requireRoles("ADMIN"), async (req: AuthRequest, res) => {
  try {
    const parsed = userCreateSchema.parse(req.body);
    if (await prisma.user.findUnique({ where: { email: parsed.email.toLowerCase().trim() } })) {
      return res.status(409).json({ ok: false, error: "Bu email allaqachon ro‘yxatdan o‘tgan" });
    }
    const created = await prisma.user.create({
      data: {
        laboratoryId: labOf(req),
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
    res.status(400).json({ ok: false, error: errorText(err, "Foydalanuvchi yaratishda xato") });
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
        password: newPassword.optional(),
      })
      .parse(req.body);
    const target = await prisma.user.findFirst({ where: { id, laboratoryId: labOf(req) } });
    if (!target) return res.status(404).json({ ok: false, error: "Foydalanuvchi topilmadi" });
    if (id === req.user!.sub && (parsed.isActive === false || (parsed.role && parsed.role !== "ADMIN"))) {
      return res.status(400).json({ ok: false, error: "O‘zingizni o‘chira yoki rolingizni pasaytira olmaysiz" });
    }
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
    res.status(400).json({ ok: false, error: errorText(err, "Yangilashda xato") });
  }
});

export default router;
