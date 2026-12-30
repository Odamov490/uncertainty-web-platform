import cron from "node-cron";
import { addDays, daysLeft } from "../../../shared/src/index";
import { prisma } from "../lib/prisma";
import { getSettings } from "../lib/settings";
import { effectiveStatus } from "./confirmations";
import { notify, telegram } from "./notify";

interface Due {
  type: string;
  id: string;
  what: string;
  due: Date;
  link: string;
  userIds?: Array<string | null>;
}

const uzDate = (d: Date) => d.toISOString().slice(0, 10).split("-").reverse().join(".");

/** Reminds once per threshold (e.g. 30 and 7 days before) and once after the date has passed. */
async function remind(laboratoryId: string, d: Due, reminderDays: number[], now: Date): Promise<string | null> {
  const left = daysLeft(d.due, now);
  const stage = left < 0 ? "expired" : reminderDays.filter((x) => left <= x).sort((a, b) => a - b)[0];
  if (stage === undefined) return null;
  const title =
    left < 0 ? `Muddati o‘tgan: ${d.what}` : left === 0 ? `Bugun tugaydi: ${d.what}` : `${left} kun qoldi: ${d.what}`;
  const fresh = await notify(
    laboratoryId,
    {
      type: left < 0 ? "EXPIRED" : "DUE_SOON",
      title,
      body: `Muddat: ${uzDate(d.due)}`,
      link: d.link,
      dedupeKey: `${d.type}:${d.id}:${d.due.toISOString().slice(0, 10)}:${stage}`,
    },
    { userIds: d.userIds }
  );
  return fresh ? `• ${title} (${uzDate(d.due)})` : null;
}

export async function checkLaboratory(laboratoryId: string, now = new Date()): Promise<string[]> {
  const settings = await getSettings(laboratoryId);
  const horizon = addDays(now, Math.max(0, ...settings.reminderDays) + 1);
  const dues: Due[] = [];

  const equipment = await prisma.equipmentCatalog.findMany({ where: { laboratoryId, status: { not: "RETIRED" } } });
  for (const eq of equipment) {
    const left = [eq.validUntil, eq.nextVerificationDue];
    const status = effectiveStatus(eq, settings.reminderDays, now);
    if (status !== eq.status) await prisma.equipmentCatalog.update({ where: { id: eq.id }, data: { status } });
    const base = { id: eq.id, link: `/equipment/${eq.id}`, userIds: [eq.responsibleId] };
    if (left[0]) dues.push({ ...base, type: "eq-cert", what: `${eq.name}: metrologik tasdiqlash`, due: left[0] });
    if (left[1]) dues.push({ ...base, type: "eq-ver", what: `${eq.name}: verifikatsiya`, due: left[1] });
  }

  await prisma.referenceMaterial.updateMany({
    where: { laboratoryId, status: "ACTIVE", validUntil: { lt: addDays(now.toISOString().slice(0, 10), 0) } },
    data: { status: "EXPIRED" },
  });
  const [materials, qc, authorizations] = await Promise.all([
    prisma.referenceMaterial.findMany({ where: { laboratoryId, status: { not: "DEPLETED" }, validUntil: { lte: horizon } } }),
    prisma.qcPlanItem.findMany({ where: { laboratoryId, isActive: true, nextDueAt: { lte: horizon } } }),
    prisma.authorization.findMany({ where: { laboratoryId, validUntil: { lte: horizon } }, include: { user: true } }),
  ]);
  dues.push(
    ...materials.map((m) => ({ type: "rm", id: m.id, what: `${m.name} (etalon/CRM)`, due: m.validUntil!, link: "/reference-materials" })),
    ...qc.map((q) => ({ type: "qc", id: q.id, what: `Nazorat ishi: ${q.subject}`, due: q.nextDueAt!, link: "/qc-plan", userIds: [q.responsibleId] })),
    ...authorizations.map((a) => ({ type: "auth", id: a.id, what: `Vakolat: ${a.user.fullName}`, due: a.validUntil!, link: "/authorizations", userIds: [a.userId] }))
  );

  if (settings.methodVerificationDays > 0) {
    const verified = await prisma.formulaTemplate.findMany({ where: { laboratoryId, verificationStatus: "VERIFIED", lastVerifiedAt: { not: null } } });
    for (const t of verified) {
      const due = addDays(t.lastVerifiedAt!, settings.methodVerificationDays);
      if (daysLeft(due, now) < 0) await prisma.formulaTemplate.update({ where: { id: t.id }, data: { verificationStatus: "EXPIRED" } });
      dues.push({ type: "method", id: t.id, what: `${t.name}: metod verifikatsiyasi`, due, link: "/methods" });
    }
  }

  const lines: string[] = [];
  for (const d of dues) {
    const line = await remind(laboratoryId, d, settings.reminderDays, now);
    if (line) lines.push(line);
  }
  return lines;
}

export async function runDailyJob(now = new Date()) {
  const labs = await prisma.laboratory.findMany({ where: { status: "ACTIVE" } });
  // There is one Telegram chat, so it receives only the reminders of its own laboratory.
  const telegramLab = process.env.TELEGRAM_LAB_CODE || "SLM";
  for (const lab of labs) {
    try {
      const lines = await checkLaboratory(lab.id, now);
      if (lines.length && lab.code === telegramLab) await telegram(`${lab.name}\n${lines.join("\n")}`);
    } catch (err) {
      console.error(`Daily check failed for ${lab.code}:`, err);
    }
  }
}

export function startDailyJob() {
  cron.schedule("0 7 * * *", () => runDailyJob(), { timezone: "Asia/Tashkent" });
  // Catch up after a restart; reminders already sent are not repeated.
  setTimeout(() => runDailyJob().catch((err) => console.error("Daily check failed:", err)), 15000).unref();
}
