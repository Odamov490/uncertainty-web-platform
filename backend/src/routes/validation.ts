import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Router } from "express";
import { runControlSuite } from "../../../shared/src/index";
import { requireLevel } from "../lib/crud";
import { parseJson } from "../lib/fields";
import { route } from "../lib/http";
import { prisma } from "../lib/prisma";
import { type AuthRequest, labOf, logAudit, requireAuth } from "../middleware/auth";

/**
 * GIT_COMMIT when it is provided; otherwise a fingerprint of the calculation
 * code itself. It changes exactly when the calculations change, so an old
 * validation becomes outdated without anyone having to maintain a number.
 */
function detectVersion(): string {
  if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT.slice(0, 12);
  const dir = path.dirname(require.resolve("../../../shared/src/index"));
  const hash = createHash("sha256");
  for (const f of readdirSync(dir).filter((x) => /\.(js|ts)$/.test(x) && !x.endsWith(".d.ts")).sort()) {
    hash.update(f).update(readFileSync(path.join(dir, f)));
  }
  return `yadro-${hash.digest("hex").slice(0, 10)}`;
}
export const APP_VERSION = detectVersion();

const router = Router();

async function present(req: AuthRequest, take: number) {
  const rows = await prisma.softwareValidationRecord.findMany({ where: { laboratoryId: labOf(req) }, orderBy: { createdAt: "desc" }, take });
  const users = await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.runById ?? "") } }, select: { id: true, fullName: true } });
  return rows.map(({ resultJson, ...r }) => ({
    ...r,
    runBy: users.find((u) => u.id === r.runById)?.fullName ?? null,
    outdated: r.appVersion !== APP_VERSION,
    result: parseJson<unknown[]>(resultJson, []),
  }));
}

router.get("/", requireAuth, route<AuthRequest>(async (req, res) => {
  res.json({ ok: true, data: { appVersion: APP_VERSION, records: await present(req, 20) } });
}));

router.post("/run", requireAuth, route<AuthRequest>(async (req, res) => {
  requireLevel(req, "review");
  const result = runControlSuite();
  const passed = result.filter((r) => r.passed).length;
  const row = await prisma.softwareValidationRecord.create({
    data: {
      laboratoryId: labOf(req), appVersion: APP_VERSION, runById: req.user!.sub,
      total: result.length, passed, failed: result.length - passed, resultJson: JSON.stringify(result),
    },
  });
  await logAudit({ userId: req.user!.sub, action: "VALIDATE", entityType: "SoftwareValidation", entityId: row.id, details: { version: APP_VERSION, passed, total: result.length } });
  res.status(201).json({ ok: true, data: (await present(req, 1))[0] });
}));

export default router;
