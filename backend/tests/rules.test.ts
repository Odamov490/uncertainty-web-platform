/** Automatic rules. Needs DATABASE_URL pointing to a disposable, migrated database. */
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "unc-uploads-"));
const run = Date.now().toString(36).slice(-5).toUpperCase();

describe("automatic metrology rules", () => {
  let base = "";
  let server: any;
  let prisma: typeof import("../src/lib/prisma").prisma;
  let checkLaboratory: typeof import("../src/services/dailyJob").checkLaboratory;
  let A = "";
  let B = "";
  let lab = "";

  async function call(token: string, method: string, url: string, body?: unknown) {
    const form = body instanceof FormData;
    const res = await fetch(base + url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body && !form ? { "Content-Type": "application/json" } : {}) },
      body: form ? body : body ? JSON.stringify(body) : undefined,
    });
    const json = (res.headers.get("content-type") || "").includes("json") ? await res.json() : null;
    return { status: res.status, data: json?.data, error: json?.error, code: json?.code, res };
  }
  const make = async (url: string, body: unknown, token = A) => {
    const r = await call(token, "POST", url, body);
    assert.equal(r.status, 201, `${url}: ${r.error}`);
    return r.data;
  };
  const point = (reading: string) => ({ points: [{ nominal: "100", readings: reading, referenceU: "0,02", mpe: "0,5" }] });
  const verify = async (equipmentId: string, reading: string, date: string) => {
    const v = await make("/verifications/equipment", { equipmentId, date, data: point(reading) });
    assert.equal((await call(A, "POST", `/verifications/equipment/${v.id}/submit`)).status, 200);
    const ok = await call(A, "POST", `/verifications/equipment/${v.id}/approve`);
    assert.equal(ok.status, 200, ok.error);
    return ok.data;
  };
  const protocol = (equipmentId: string, date: string) => ({
    date, formula: "a", variables: ["a"], meta: { a: { U: "0.1", k: "2" } },
    rows: [{ a: "1" }, { a: "1.1" }, { a: "1.2" }],
    equipment: [{ id: equipmentId, param: "a", name: "Tarozi" }],
  });
  const status = async (id: string) => (await call(A, "GET", `/equipment/${id}`)).data.status;

  before(async () => {
    const app = (await import("../src/index")).default;
    ({ prisma } = await import("../src/lib/prisma"));
    ({ checkLaboratory } = await import("../src/services/dailyJob"));
    server = app.listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
    const signup = (code: string) =>
      call("", "POST", "/auth/register", { laboratoryName: `Lab ${code}`, laboratoryCode: code, email: `${code}@example.com`, password: "password123", fullName: `Head ${code}` });
    const [a, b] = [await signup(`R${run}`), await signup(`S${run}`)];
    assert.equal(a.status, 201, a.error);
    A = a.data.token;
    B = b.data.token;
    lab = a.data.user.laboratory.id;
  });
  after(async () => {
    server?.close();
    await prisma?.$disconnect();
  });

  it("failed verification blocks the equipment and collects the affected documents", async () => {
    const eq = await make("/equipment", { code: "R1", name: "Tarozi" });
    const other = await make("/equipment", { code: "R2", name: "Boshqa" });
    await verify(eq.id, "100,01 100,02 99,99", "2026-03-01");
    const early = await make("/protocols", protocol(eq.id, "2026-02-01"));
    const inside = await make("/protocols", protocol(eq.id, "2026-04-01"));
    const cancelled = await make("/protocols", protocol(eq.id, "2026-04-02"));
    await call(A, "POST", `/protocols/${cancelled.id}/status`, { status: "CANCELLED", reason: "Xato ochilgan" });
    await make("/protocols", protocol(other.id, "2026-04-01"));

    const failed = await verify(eq.id, "103 103,1 102,9", "2026-05-01");
    assert.equal(failed.conclusion, "YAROQSIZ");
    assert.equal(await status(eq.id), "BLOCKED");
    const cases = (await call(A, "GET", `/nonconformities?equipmentId=${eq.id}`)).data;
    assert.equal(cases.length, 1);
    const c = (await call(A, "GET", `/nonconformities/${cases[0].id}`)).data;
    assert.equal(c.lastGoodAt.slice(0, 10), "2026-03-01");
    const targets = c.impacts.map((i: any) => i.targetId);
    assert.ok(targets.includes(inside.id));
    assert.ok(!targets.includes(early.id), "documents before the last good date are not affected");
    assert.ok(!targets.includes(cancelled.id));
    assert.ok(!targets.includes(failed.id), "the failed verification itself is the cause, not an impact");
    assert.equal(c.impacts.filter((i: any) => i.targetType === "PROTOCOL").length, 1);
    const bell = (await call(A, "GET", "/notifications")).data;
    assert.ok(bell.items.some((n: any) => n.type === "NONCONFORMITY" && n.link.endsWith(c.id)));

    // An earlier last good date widens the list.
    const wider = await call(A, "PUT", `/nonconformities/${c.id}`, { lastGoodAt: "2026-01-15" });
    assert.ok(wider.data.impacts.some((i: any) => i.targetId === early.id));

    // Closing needs a decision, and a completion date where work was required.
    const close = () => call(A, "POST", `/nonconformities/${c.id}/close`, { conclusion: "Baholandi" });
    assert.equal((await close()).status, 409);
    const ids = wider.data.impacts.map((i: any) => i.id);
    await call(A, "PATCH", `/nonconformities/${c.id}/impacts`, { ids, decision: "TASIR_YOQ" });
    await call(A, "PATCH", `/nonconformities/${c.id}/impacts`, { ids: [ids[0]], decision: "QAYTA_SINOV" });
    assert.equal((await close()).status, 409);
    await call(A, "PATCH", `/nonconformities/${c.id}/impacts`, { ids: [ids[0]], completedAt: "2026-05-10" });
    assert.equal((await close()).data.status, "CLOSED");
    assert.equal((await call(B, "GET", `/nonconformities/${c.id}`)).status, 404);

    // Approving a document with blocked equipment needs a written reason.
    await call(A, "POST", `/protocols/${inside.id}/status`, { status: "REVIEW" });
    const refused = await call(A, "POST", `/protocols/${inside.id}/status`, { status: "APPROVED" });
    assert.equal(refused.status, 409);
    assert.equal(refused.code, "BLOCKED_EQUIPMENT");
    const accepted = await call(A, "POST", `/protocols/${inside.id}/status`, { status: "APPROVED", reason: "Qayta o‘lchash bilan tasdiqlangan" });
    assert.equal(accepted.status, 200, accepted.error);

    await verify(eq.id, "100 100,01 100", "2026-06-01");
    assert.notEqual(await status(eq.id), "BLOCKED");
  });

  it("negative confirmation record blocks the equipment once", async () => {
    const eq = await make("/equipment", { code: "R3", name: "Termometr" });
    const base = { equipmentId: eq.id, typeCode: "KALIBRLASH", certificateNo: "K-1" };
    const good = await make("/metrological-records", { ...base, performedAt: "2026-01-10", conformity: "MUVOFIQ" });
    assert.equal(good.validUntil.slice(0, 10), "2027-01-10", "validity follows the interval of the type");
    const bad = await make("/metrological-records", { ...base, performedAt: "2026-06-10", conformity: "MUVOFIQ_EMAS" });
    assert.equal(await status(eq.id), "BLOCKED");
    await call(A, "PUT", `/metrological-records/${bad.id}`, { notes: "izoh" });
    const cases = (await call(A, "GET", `/nonconformities?equipmentId=${eq.id}`)).data;
    assert.equal(cases.length, 1);
    assert.equal(cases[0].lastGoodAt.slice(0, 10), "2026-01-10");
    assert.equal((await call(A, "DELETE", `/metrological-records/${bad.id}`)).status, 409);
    assert.equal((await call(A, "POST", "/metrological-records", { ...base, certificateNo: "", performedAt: "2026-07-01", conformity: "MUVOFIQ" })).status, 400);
  });

  it("sets due statuses and reminds once per threshold", async () => {
    const now = new Date("2026-06-15T05:00:00Z");
    const mk = (code: string, validUntil: string) => make("/equipment", { code, name: code, validUntil });
    const soon = await mk("D-SOON", "2026-07-01");
    const past = await mk("D-PAST", "2026-06-14");
    const last = await mk("D-LAST", "2026-06-15");
    const fine = await mk("D-FINE", "2027-06-15");
    const lines = await checkLaboratory(lab, now);
    const stored = async (id: string) => (await prisma.equipmentCatalog.findUniqueOrThrow({ where: { id } })).status;
    assert.equal(await stored(soon.id), "DUE_SOON");
    assert.equal(await stored(past.id), "EXPIRED");
    assert.equal(await stored(last.id), "DUE_SOON");
    assert.equal(await stored(fine.id), "ACTIVE");
    assert.ok(lines.some((l) => l.includes("D-SOON")) && !lines.some((l) => l.includes("D-FINE")));
    assert.equal((await checkLaboratory(lab, now)).length, 0, "the same day does not remind twice");
    const later = await checkLaboratory(lab, new Date("2026-06-25T05:00:00Z"));
    assert.ok(later.some((l) => l.includes("6 kun qoldi: D-SOON")), "the 7 day threshold reminds again");
  });

  it("accepts only real PDF, PNG or JPG and serves them to the laboratory alone", async () => {
    const eq = await make("/equipment", { code: "R4", name: "Manometr" });
    const rec = await make("/metrological-records", { equipmentId: eq.id, typeCode: "KALIBRLASH", certificateNo: "K-9", performedAt: "2026-01-10", conformity: "MUVOFIQ" });
    const url = `/metrological-records/${rec.id}/attachment`;
    const send = (bytes: string, name: string) => {
      const f = new FormData();
      f.append("file", new Blob([bytes], { type: "application/pdf" }), name);
      return call(A, "POST", url, f);
    };
    assert.equal((await send("<script>alert(1)</script>", "a.pdf")).status, 400);
    assert.equal((await send("%PDF-" + "x".repeat(10 * 1024 * 1024 + 1), "katta.pdf")).status, 413);
    const ok = await send("%PDF-1.4 test", "../../Kalibrlash № 5 «ў».pdf");
    assert.equal(ok.status, 200, ok.error);
    assert.ok(!ok.data.attachmentName.includes("/"));
    const got = await fetch(base + url, { headers: { Authorization: `Bearer ${A}` } });
    assert.equal(got.headers.get("content-type"), "application/pdf");
    assert.equal(await got.text(), "%PDF-1.4 test");
    assert.equal((await fetch(base + url)).status, 401);
    assert.equal((await call(B, "GET", url)).status, 404);
  });

  it("warns about unverified methods, cancelled documents and missing authorizations", async () => {
    const eq = await make("/equipment", { code: "R5", name: "Shtangensirkul" });
    const system = (await call(A, "GET", "/templates")).data.find((t: any) => t.isSystem);
    const doc = await make("/normative-documents", { code: `ICHKI-${run}`, docType: "ICHKI", status: "CANCELLED" });
    const p = await make("/protocols", { ...protocol(eq.id, "2026-06-01"), templateId: system.id, normDocumentId: doc.id });
    const codes = async () => (await call(A, "GET", `/protocols/${p.id}`)).data.warnings.map((w: any) => w.code).sort();
    assert.deepEqual(await codes(), ["DOCUMENT_CANCELLED", "METHOD_NOT_VERIFIED", "NOT_AUTHORIZED", "NOT_AUTHORIZED"]);

    const me = (await call(A, "GET", "/auth/me")).data.id;
    await make("/authorizations", { userId: me, kind: "EQUIPMENT", refId: eq.id, validUntil: "2030-01-01" });
    await make("/authorizations", { userId: me, kind: "METHOD", refId: system.id });
    const scope = await make("/scope-items", { indicatorName: "Zichlik", methodTemplateId: system.id, equipmentIds: [eq.id] });
    assert.deepEqual(await codes(), ["DOCUMENT_CANCELLED", "METHOD_NOT_VERIFIED"]);

    // Verifying a shared template gives the laboratory its own verified copy; other laboratories are unaffected.
    const v = await make("/verifications/method", { methodTemplateId: system.id, blocks: { repText: "10 10,1 10 10,1 10 10,1" }, criteria: { maxRsdPct: "5" } });
    await call(A, "POST", `/verifications/method/${v.id}/submit`);
    assert.equal((await call(A, "POST", `/verifications/method/${v.id}/approve`)).status, 200);
    assert.deepEqual(await codes(), ["DOCUMENT_CANCELLED"]);
    assert.equal((await call(A, "GET", `/scope-items/${scope.id}`)).data.methodTemplate.verificationStatus, "VERIFIED");
    const forB = (await call(B, "GET", "/templates")).data.find((t: any) => t.key === system.key);
    assert.equal(forB.verificationStatus, "NOT_VERIFIED");
    assert.equal((await call(A, "GET", "/dashboard")).data.scope.pct, 100);
  });

  it("flags the environment, control charts and proficiency results", async () => {
    const room = await make("/locations", { name: "101-xona", tempMin: 18, tempMax: 25, humidityMin: null, humidityMax: 70 });
    const log = (temperature: number) => make("/environment-logs", { locationId: room.id, measuredAt: "2026-06-01T09:00", temperature });
    assert.equal((await log(20)).outOfRange, false);
    assert.equal((await log(27.5)).outOfRange, true);
    const chart = await make("/control-series", { name: "Nazorat namunasi", centerValue: 10, sdValue: 0.1 });
    const add = (value: number, date: string) => make(`/control-series/${chart.id}/points`, { value, date });
    assert.equal((await add(10.05, "2026-06-01")).violation, "");
    assert.equal((await add(10.5, "2026-06-03")).violation, "R1_3S");
    const pt = await make("/proficiency", { provider: "Provayder", date: "2026-05-01", data: { xLab: "10,6", xRef: "10", sigmaPt: "0,15" } });
    assert.equal(pt.conclusion, "QONIQARSIZ");
    assert.equal(pt.actionStatus, "OCHIQ");
    const types = (await call(A, "GET", "/notifications")).data.items.map((n: any) => n.type);
    for (const t of ["ENVIRONMENT", "CONTROL_CHART", "PT"]) assert.ok(types.includes(t), t);
  });

  it("moves the next quality control date after each activity", async () => {
    const plan = await make("/qc-plan", { subject: "Takroriy sinov", method: "TAKRORIY_SINOV", intervalDays: 30 });
    await make(`/qc-plan/${plan.id}/activities`, { date: "2026-06-01", conclusion: "QONIQARLI" });
    const row = (await call(A, "GET", `/qc-plan/${plan.id}`)).data;
    assert.equal(row.nextDueAt.slice(0, 10), "2026-07-01");
    const events = (await call(A, "GET", "/calendar?year=2026")).data.filter((e: any) => e.title === "Takroriy sinov");
    assert.equal(events.length, 7);
    assert.equal(events.filter((e: any) => !e.planned).length, 1);
  });

  it("imports the scope once, validates settings, runs the software validation", async () => {
    const rows = [{ productGroup: "Beton", indicatorName: "Mustahkamlik" }, { productGroup: "Beton", indicatorName: "Mustahkamlik" }, { productGroup: "Beton", indicatorName: "Zichlik" }];
    assert.deepEqual((await call(A, "POST", "/scope-items/import", { rows })).data, { added: 2, skipped: 1 });
    assert.deepEqual((await call(A, "POST", "/scope-items/import", { rows })).data, { added: 0, skipped: 3 });
    const types = (await call(A, "GET", "/settings")).data.confirmationTypes;
    assert.equal(types.length, 4);
    const without = await call(A, "PUT", "/settings/confirmationTypes", { value: types.filter((t: any) => t.code !== "KALIBRLASH") });
    assert.equal(without.status, 409, "a type used in records cannot disappear");
    assert.equal((await call(A, "PUT", "/settings/reminderDays", { value: [60, 14] })).status, 200);
    assert.equal((await call(A, "PUT", "/settings/constructor", { value: 1 })).status, 404);
    const v = await call(A, "POST", "/validation/run");
    assert.equal(v.data.failed, 0);
    assert.ok(v.data.total > 50 && !v.data.outdated);
  });

  it("keeps a budget version until it is approved again and checks its numbers", async () => {
    const tpl = await make("/templates", { key: "bdj", name: "Byudjet metodi", formula: "a", variables: ["a"] });
    const s = { name: "Takrorlanuvchanlik", distribution: "standard", value: "0,3" };
    const b = await make("/uncertainty-budgets", { methodTemplateId: tpl.id, name: "Asosiy", sources: [s, { name: "Tarozi", distribution: "normal", value: "0,8" }] });
    assert.ok(Math.abs(b.result.uc - 0.5) < 1e-12);
    await call(A, "POST", `/uncertainty-budgets/${b.id}/approve`);
    const changed = (await call(A, "PUT", `/uncertainty-budgets/${b.id}`, { sources: [s] })).data;
    assert.equal(changed.version, 2);
    assert.equal(changed.approvedAt, null);
    assert.equal((await call(A, "PUT", `/uncertainty-budgets/${b.id}`, { sources: [{ ...s, value: "x" }] })).status, 400);
  });

  it("hides the new registries from other laboratories and from the wrong roles", async () => {
    for (const url of ["/equipment", "/locations", "/metrological-records", "/normative-documents", "/uncertainty-budgets", "/scope-items", "/qc-plan", "/environment-logs", "/authorizations", "/nonconformities", "/control-series", "/calendar"]) {
      assert.ok((await call(A, "GET", url)).data.length > 0, url);
      assert.equal((await call(B, "GET", url)).data.length, 0, url);
    }
    const eq = (await call(A, "GET", "/equipment?q=Tarozi")).data[0];
    assert.equal((await call(B, "POST", "/metrological-records", { equipmentId: eq.id, typeCode: "KALIBRLASH", certificateNo: "1", performedAt: "2026-01-01", conformity: "MUVOFIQ" })).status, 404);
    assert.equal((await call(B, "POST", "/nonconformities", { source: "EQUIPMENT", equipmentId: eq.id, description: "x" })).status, 404);
    await make("/auth/users", { email: `v${run}@example.com`, password: "password123", fullName: "Kuzatuvchi", role: "VIEWER" });
    const V = (await call("", "POST", "/auth/login", { email: `v${run}@example.com`, password: "password123" })).data.token;
    assert.equal((await call(V, "GET", "/equipment")).status, 200);
    for (const [url, body] of [["/equipment", { name: "x" }], ["/protocols", protocol(eq.id, "2026-01-01")], ["/validation/run", {}], ["/scope-items/import", { rows: [] }]] as const) {
      assert.equal((await call(V, "POST", url, body)).status, 403, url);
    }
  });
});
