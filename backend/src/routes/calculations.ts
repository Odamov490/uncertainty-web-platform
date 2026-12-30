import { Router } from "express";
import { z } from "zod";
import {
  calcComparison,
  calcControlChart,
  calcEquipmentMultipoint,
  calcIntermediatePrecision,
  calcLinearity,
  calcLodLoq,
  calcRepeatability,
  calcTrueness,
  calcValidationUncertainty,
  calculateGum,
} from "../../../shared/src/index";
import { calculateVerification } from "../services/verificationEngine";

const router = Router();

const gumSchema = z.object({
  resultSymbol: z.string().min(1).default("X"),
  resultUnit: z.string().default("kPa"),
  formula: z.string().min(1),
  variables: z.array(z.string().min(1)).min(1),
  meta: z.record(
    z.object({
      unit: z.string().default(""),
      U: z.number().default(0),
      k: z.number().default(2),
      mode: z.enum(["abs", "pct"]).default("abs"),
    })
  ),
  rows: z.array(z.record(z.number())).min(1),
  correlations: z
    .array(
      z.object({
        v1: z.string(),
        v2: z.string(),
        r: z.number().nullable().optional(),
        auto: z.boolean().optional(),
      })
    )
    .default([]),
  normMin: z.number().nullable().optional(),
  normMax: z.number().nullable().optional(),
  precisionMode: z.union([z.literal("auto"), z.number().min(0).max(8)]).optional(),
  calcMode: z.enum(["legacy", "gum"]).optional(),
  coverageMethod: z.enum(["student_t", "table_g1"]).optional(),
  coverageProbability: z.number().min(50).max(100).optional(),
  coverageDistribution: z.enum(["normal", "rectangular"]).optional(),
});

const verificationSchema = z.object({
  method: z.object({
    methodName: z.string().min(1),
    standardRef: z.string().default(""),
    unit: z.string().default(""),
    referenceValue: z.number(),
    referenceUncertainty: z.number().optional(),
    replicateMeasurements: z.array(z.number()).min(2),
    maxAllowedBias: z.number().optional(),
    maxAllowedRsdPct: z.number().optional(),
    maxAllowedEn: z.number().optional(),
    blankMeasurements: z.array(z.number()).optional(),
    calibrationPoints: z.array(z.object({ x: z.number(), y: z.number() })).optional(),
  }),
  instrument: z.object({
    instrumentName: z.string().min(1),
    serialNumber: z.string().optional(),
    unit: z.string().default(""),
    nominalValue: z.number(),
    indicatedMeasurements: z.array(z.number()).min(1),
    referenceValue: z.number(),
    referenceExpandedU: z.number(),
    referenceK: z.number().optional(),
    resolution: z.number().optional(),
    maxPermissibleError: z.number(),
    requiredTurMin: z.number().optional(),
  }),
});

router.post("/gum", (req, res) => {
  try {
    const parsed = gumSchema.parse(req.body);
    const result = calculateGum(parsed);
    res.json({ ok: true, data: result });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Hisoblash xatosi" });
  }
});

// Preserve legacy combined verification endpoint
router.post("/verification", (req, res) => {
  try {
    const parsed = verificationSchema.parse(req.body);
    const result = calculateVerification(parsed);
    res.json({ ok: true, data: result });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Verifikatsiya xatosi" });
  }
});

// Modular verification block calculation endpoints
router.post("/verification/multipoint", (req, res) => {
  try {
    const parsed = z
      .object({
        rule: z.enum(["SIMPLE", "GUARD_BAND", "ILAC_G8"]).default("GUARD_BAND"),
        points: z
          .array(
            z.object({
              nominal: z.number(),
              readings: z.array(z.number()).min(1),
              referenceU: z.number().default(0),
              referenceK: z.number().optional(),
              resolution: z.number().optional(),
              mpe: z.number(),
              mpeMode: z.enum(["abs", "pct"]).optional(),
            })
          )
          .min(1),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcEquipmentMultipoint(parsed.points, parsed.rule) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/control-chart", (req, res) => {
  try {
    const parsed = z
      .object({
        values: z.array(z.number()).min(2),
        center: z.number().optional(),
        sd: z.number().optional(),
        baselineCount: z.number().optional(),
      })
      .parse(req.body);
    res.json({
      ok: true,
      data: calcControlChart(parsed.values, {
        center: parsed.center,
        sd: parsed.sd,
        baselineCount: parsed.baselineCount,
      }),
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/comparison", (req, res) => {
  try {
    const parsed = z
      .object({
        xLab: z.number(),
        xRef: z.number(),
        uLab: z.number().optional(),
        uRef: z.number().optional(),
        sigmaPt: z.number().optional(),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcComparison(parsed) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/repeatability", (req, res) => {
  try {
    const parsed = z
      .object({
        values: z.array(z.number()).min(2),
        sigmaR: z.number().nullable().optional(),
        maxRsdPct: z.number().nullable().optional(),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcRepeatability(parsed) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/intermediate-precision", (req, res) => {
  try {
    const parsed = z
      .object({
        groups: z.array(z.array(z.number()).min(2)).min(2),
        maxRsdIpPct: z.number().nullable().optional(),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcIntermediatePrecision(parsed) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/trueness", (req, res) => {
  try {
    const parsed = z
      .object({
        values: z.array(z.number()).min(2),
        muRef: z.number(),
        uRef: z.number(),
        kRef: z.number().optional(),
        recoveryMin: z.number().nullable().optional(),
        recoveryMax: z.number().nullable().optional(),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcTrueness(parsed) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/linearity", (req, res) => {
  try {
    const parsed = z
      .object({
        x: z.array(z.number()).min(3),
        y: z.array(z.number()).min(3),
        minR2: z.number().nullable().optional(),
        minR: z.number().nullable().optional(),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcLinearity(parsed) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/lod-loq", (req, res) => {
  try {
    const parsed = z
      .object({
        method: z.enum(["linearity", "blank"]),
        syx: z.number().optional(),
        slope: z.number().optional(),
        blankValues: z.array(z.number()).optional(),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcLodLoq(parsed) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

router.post("/verification/validation-uncertainty", (req, res) => {
  try {
    const parsed = z
      .object({
        uRwPct: z.number().nullable().optional(),
        biasPct: z.number().nullable().optional(),
        uRefPct: z.number().nullable().optional(),
        nominalValue: z.number().nullable().optional(),
        k: z.number().optional(),
      })
      .parse(req.body);
    res.json({ ok: true, data: calcValidationUncertainty(parsed) });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Xato" });
  }
});

export default router;
