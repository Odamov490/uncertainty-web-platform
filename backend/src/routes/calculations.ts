import { Router } from "express";
import { z } from "zod";
import { calculateGum } from "../services/gumEngine";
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
    .array(z.object({ v1: z.string(), v2: z.string() }))
    .default([]),
  normMin: z.number().nullable().optional(),
  normMax: z.number().nullable().optional(),
  precisionMode: z.union([z.literal("auto"), z.number().min(0).max(8)]).optional(),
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
    calibrationPoints: z
      .array(z.object({ x: z.number(), y: z.number() }))
      .optional(),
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

router.post("/verification", (req, res) => {
  try {
    const parsed = verificationSchema.parse(req.body);
    const result = calculateVerification(parsed);
    res.json({ ok: true, data: result });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Verifikatsiya xatosi" });
  }
});

export default router;
