import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest, logAudit, requireAuth, requireRoles } from "../middleware/auth";

const router = Router();

const equipmentSchema = z.object({
  code: z.string().optional().nullable(),
  param: z.string().min(1),
  name: z.string().min(1),
  range: z.string().default(""),
  unit: z.string().default(""),
  error: z.string().default("0"),
  mode: z.enum(["abs", "pct"]).default("abs"),
  serialNumber: z.string().default(""),
  notes: z.string().default(""),
  isActive: z.boolean().optional(),
});

router.get("/", requireAuth, async (_req, res) => {
  try {
    const items = await prisma.equipmentCatalog.findMany({
      orderBy: [{ param: "asc" }, { name: "asc" }],
    });
    res.json({ ok: true, data: items });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.post("/", requireAuth, requireRoles("ADMIN", "ENGINEER"), async (req: AuthRequest, res) => {
  try {
    const parsed = equipmentSchema.parse(req.body);
    const created = await prisma.equipmentCatalog.create({
      data: {
        code: parsed.code?.trim() || null,
        param: parsed.param.trim(),
        name: parsed.name.trim(),
        range: parsed.range,
        unit: parsed.unit,
        error: parsed.error,
        mode: parsed.mode,
        serialNumber: parsed.serialNumber,
        notes: parsed.notes,
        isActive: parsed.isActive ?? true,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "CREATE",
      entityType: "EquipmentCatalog",
      entityId: created.id,
      details: { name: created.name, param: created.param },
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Uskuna yaratishda xato" });
  }
});

router.put("/:id", requireAuth, requireRoles("ADMIN", "ENGINEER"), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const parsed = equipmentSchema.partial().parse(req.body);
    const updated = await prisma.equipmentCatalog.update({
      where: { id },
      data: {
        ...parsed,
        code: parsed.code === undefined ? undefined : parsed.code?.trim() || null,
      },
    });
    await logAudit({
      userId: req.user?.sub,
      action: "UPDATE",
      entityType: "EquipmentCatalog",
      entityId: updated.id,
      details: parsed,
    });
    res.json({ ok: true, data: updated });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Yangilashda xato" });
  }
});

router.delete("/:id", requireAuth, requireRoles("ADMIN", "ENGINEER"), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    await prisma.equipmentCatalog.delete({ where: { id } });
    await logAudit({
      userId: req.user?.sub,
      action: "DELETE",
      entityType: "EquipmentCatalog",
      entityId: id,
    });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "O‘chirishda xato" });
  }
});

export default router;
