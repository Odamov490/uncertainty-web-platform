import { PrismaClient } from "@prisma/client";
import { Router } from "express";

const prisma = new PrismaClient();
const router = Router();

router.get("/", async (_req, res) => {
  try {
    const items = await prisma.protocol.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    res.json({ ok: true, data: items });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const item = await prisma.protocol.findUnique({ where: { id: req.params.id } });
    if (!item) return res.status(404).json({ ok: false, error: "Bayonnoma topilmadi" });
    res.json({ ok: true, data: item });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "DB xatosi" });
  }
});

router.post("/", async (req, res) => {
  try {
    const payload = req.body || {};
    const created = await prisma.protocol.create({
      data: {
        date: String(payload.date || new Date().toISOString().slice(0, 10)),
        product: String(payload.product || ""),
        normStd: String(payload.normStd || ""),
        methodStd: String(payload.methodStd || ""),
        resultSymbol: String(payload.resultSymbol || "X"),
        resultUnit: String(payload.resultUnit || "kPa"),
        formula: String(payload.formula || "F*1000/(l*b)"),
        payloadJson: JSON.stringify(payload),
      },
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "Saqlashda xato" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await prisma.protocol.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || "O‘chirishda xato" });
  }
});

export default router;
