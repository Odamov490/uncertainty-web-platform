import { Router } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

// Public QR verification endpoint — returns NO personal data!
router.get("/:token", async (req, res) => {
  const token = String(req.params.token).trim();
  if (!token) {
    return res.status(400).json({ ok: false, error: "Token ko‘rsatilmagan" });
  }

  try {
    const proto = await prisma.protocol.findUnique({
      where: { verifyToken: token },
      select: {
        code: true,
        date: true,
        product: true,
        normStd: true,
        status: true,
        approvedAt: true,
        laboratory: { select: { name: true, accreditationNo: true } },
        lastResultJson: true,
      },
    });
    if (proto) {
      let conclusion = "—";
      try {
        const parsed = proto.lastResultJson ? JSON.parse(proto.lastResultJson) : null;
        conclusion = parsed?.decision?.status || "—";
      } catch {
        conclusion = "—";
      }
      return res.json({
        ok: true,
        data: {
          kind: "PROTOCOL",
          number: proto.code,
          date: proto.date,
          subject: proto.product || proto.normStd || "Noaniqlik bayonnomasi",
          status: proto.status,
          conclusion,
          approvedAt: proto.approvedAt,
          laboratory: proto.laboratory,
        },
      });
    }

    const eqVer = await prisma.equipmentVerification.findUnique({
      where: { verifyToken: token },
      select: {
        number: true,
        date: true,
        type: true,
        conclusion: true,
        status: true,
        approvedAt: true,
        laboratory: { select: { name: true, accreditationNo: true } },
        equipment: { select: { name: true, serialNumber: true } },
      },
    });
    if (eqVer) {
      return res.json({
        ok: true,
        data: {
          kind: "EQUIPMENT_VERIFICATION",
          number: eqVer.number,
          date: eqVer.date,
          subject: `${eqVer.equipment.name} (${eqVer.type})`,
          status: eqVer.status,
          conclusion: eqVer.conclusion,
          approvedAt: eqVer.approvedAt,
          laboratory: eqVer.laboratory,
        },
      });
    }

    const meVer = await prisma.methodVerification.findUnique({
      where: { verifyToken: token },
      select: {
        number: true,
        date: true,
        methodStandard: true,
        analyte: true,
        conclusion: true,
        status: true,
        approvedAt: true,
        laboratory: { select: { name: true, accreditationNo: true } },
      },
    });
    if (meVer) {
      return res.json({
        ok: true,
        data: {
          kind: "METHOD_VERIFICATION",
          number: meVer.number,
          date: meVer.date,
          subject: meVer.methodStandard || meVer.analyte || "Metod verifikatsiyasi",
          status: meVer.status,
          conclusion: meVer.conclusion,
          approvedAt: meVer.approvedAt,
          laboratory: meVer.laboratory,
        },
      });
    }

    return res.status(404).json({ ok: false, error: "Hujjat topilmadi" });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || "Tekshirish xatosi" });
  }
});

export default router;
