/** Needs DATABASE_URL pointing to a disposable, migrated database. */
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import app from "../src/index";
import { prisma } from "../src/lib/prisma";

const server = app.listen(0);
const base = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
const run = Date.now().toString(36).slice(-5).toUpperCase();

async function call(token: string, method: string, path: string, body?: unknown) {
  const res = await fetch(base() + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (res.headers.get("content-type") || "").includes("json") ? await res.json() : null;
  return { status: res.status, data: json?.data, error: json?.error };
}

const signup = (code: string) =>
  call("", "POST", "/auth/register", {
    laboratoryName: `Lab ${code}`,
    laboratoryCode: code,
    email: `${code}@example.com`,
    password: "password123",
    fullName: `Head ${code}`,
  });

const point = { nominal: "100", readings: "99,99 100,01 100", mpe: "1" };
const protocol = {
  formula: "a*b",
  variables: ["a", "b"],
  meta: { a: { U: "0.1", k: "2" }, b: { U: "0.1", k: "2" } },
  rows: [{ a: "1", b: "2" }, { a: "1.1", b: "2.1" }],
  correlations: [{ v1: "a", v2: "b", r: 0.25, auto: false }],
  coverageMethod: "table_g1",
  coverageProbability: 99,
  coverageDistribution: "normal",
};

let A = "";
let B = "";
let labB = "";
const ids: Record<string, string> = {};

describe("laboratory isolation and workflow", () => {
  before(async () => {
    const a = await signup(`A${run}`);
    const b = await signup(`B${run}`);
    assert.equal(a.status, 201, a.error);
    A = a.data.token;
    B = b.data.token;
    labB = b.data.user.laboratory.id;
    const make = async (key: string, path: string, body: unknown) => {
      const r = await call(A, "POST", path, body);
      assert.equal(r.status, 201, `${path}: ${r.error}`);
      ids[key] = r.data.id;
      return r.data;
    };
    await make("eq", "/equipment", { code: "E1", param: "a", name: "Tarozi", validUntil: "2020-01-01" });
    await make("tpl", "/templates", { key: "own", name: "Own", formula: "a", variables: ["a"] });
    await make("proto", "/protocols", protocol);
    await make("eqv", "/verifications/equipment", { equipmentId: ids.eq, data: { points: [point] } });
    await make("mev", "/verifications/method", {
      methodTemplateId: ids.tpl,
      blocks: { repText: "10,1 10,2" },
      criteria: { maxRsdPct: "5" },
    });
    await make("series", "/control-series", { equipmentId: ids.eq, name: "S" });
    await make("pt", "/proficiency", {
      provider: "PT org",
      date: "2026-01-01",
      data: { xLab: "10", xRef: "10", sigmaPt: "1" },
    });
    await make("user", "/auth/users", {
      email: `u${run}@example.com`,
      password: "password123",
      fullName: "Exec",
      role: "EXECUTOR",
    });
  });
  after(async () => {
    server.close();
    await prisma.$disconnect();
  });

  it("hides every list from other laboratories", async () => {
    for (const path of [
      "/equipment",
      "/protocols",
      "/verifications/equipment",
      "/verifications/method",
      "/control-series",
      "/proficiency",
    ]) {
      assert.equal((await call(A, "GET", path)).data.length, 1, path);
      assert.equal((await call(B, "GET", path)).data.length, 0, path);
    }
    const tplB = (await call(B, "GET", "/templates")).data;
    assert.ok(!tplB.some((t: any) => t.id === ids.tpl));
    assert.equal((await call(B, "GET", "/auth/users")).data.length, 1);
    assert.ok((await call(B, "GET", "/audit")).data.every((l: any) => l.entityId === labB));
    const dash = (await call(B, "GET", "/dashboard")).data;
    assert.equal(dash.totals.protocols, 0);
    assert.equal(dash.dueEquipment.length, 0);
  });

  it("returns 404 for foreign records on every by-id route", async () => {
    const attempts: Array<[string, string, unknown?]> = [
      ["GET", `/equipment/${ids.eq}`],
      ["PUT", `/equipment/${ids.eq}`, { name: "hack" }],
      ["DELETE", `/equipment/${ids.eq}`],
      ["PUT", `/templates/${ids.tpl}`, { name: "hack" }],
      ["DELETE", `/templates/${ids.tpl}`],
      ["GET", `/protocols/${ids.proto}`],
      ["PUT", `/protocols/${ids.proto}`, protocol],
      ["GET", `/protocols/${ids.proto}/pdf`],
      ["POST", `/protocols/${ids.proto}/duplicate`],
      ["POST", `/protocols/${ids.proto}/status`, { status: "REVIEW" }],
      ["DELETE", `/protocols/${ids.proto}`],
      ["GET", `/verifications/equipment/${ids.eqv}`],
      ["PUT", `/verifications/equipment/${ids.eqv}`, { data: { points: [point] } }],
      ["POST", `/verifications/equipment/${ids.eqv}/submit`],
      ["POST", `/verifications/equipment/${ids.eqv}/duplicate`],
      ["GET", `/verifications/method/${ids.mev}`],
      ["PUT", `/verifications/method/${ids.mev}`, { blocks: { repText: "1 2" } }],
      ["POST", `/verifications/method/${ids.mev}/submit`],
      ["POST", `/control-series/${ids.series}/points`, { value: 1 }],
      ["DELETE", `/control-series/${ids.series}`],
      ["PATCH", `/proficiency/${ids.pt}`, { correctiveAction: "x" }],
      ["DELETE", `/proficiency/${ids.pt}`],
      ["PATCH", `/auth/users/${ids.user}`, { password: "hacked12345" }],
      ["POST", "/verifications/equipment", { equipmentId: ids.eq, data: { points: [point] } }],
      ["POST", "/control-series", { equipmentId: ids.eq, name: "x" }],
    ];
    for (const [method, path, body] of attempts) {
      assert.equal((await call(B, method, path, body)).status, 404, `${method} ${path}`);
    }
    const foreignTemplate = await call(B, "POST", "/verifications/method", {
      methodTemplateId: ids.tpl,
      blocks: { repText: "1 2" },
    });
    assert.equal(foreignTemplate.status, 404);
    assert.equal((await call(B, "GET", "/platform/laboratories")).status, 403);
  });

  it("stores coverage and manual correlation, computes on the server", async () => {
    const p = (await call(A, "GET", `/protocols/${ids.proto}`)).data;
    assert.equal(p.coverageProbability, 99);
    assert.equal(p.lastResult.k, 2.576);
    assert.equal(p.correlations[0].r, 0.25);
    assert.equal(p.lastResult.correlationDetails[0].source, "manual");
  });

  it("lets executors create but not approve; approved protocols are immutable", async () => {
    const login = await call("", "POST", "/auth/login", {
      email: `u${run}@example.com`,
      password: "password123",
    });
    const E = login.data.token;
    assert.equal((await call(E, "POST", "/protocols", protocol)).status, 201);
    const url = `/protocols/${ids.proto}`;
    assert.equal((await call(A, "POST", `${url}/status`, { status: "APPROVED" })).status, 409);
    // An executor works only with their own documents.
    assert.equal((await call(E, "POST", `${url}/status`, { status: "REVIEW" })).status, 403);
    assert.equal((await call(E, "PUT", url, protocol)).status, 403);
    assert.equal((await call(A, "POST", `${url}/status`, { status: "REVIEW" })).status, 200);
    assert.equal((await call(E, "POST", `${url}/status`, { status: "APPROVED" })).status, 403);
    assert.equal((await call(A, "POST", `${url}/status`, { status: "APPROVED" })).status, 200);
    assert.equal((await call(A, "PUT", url, protocol)).status, 409);
    assert.equal((await call(A, "DELETE", url)).status, 409);
    assert.equal((await call(A, "POST", `${url}/status`, { status: "DRAFT" })).status, 400);
    const reopened = await call(A, "POST", `${url}/status`, { status: "DRAFT", reason: "Xato tuzatildi" });
    assert.equal(reopened.data.version, 2);
    assert.equal(reopened.data.revisions.length, 1);
    assert.equal(reopened.data.approvedAt, null);

    await call(A, "PATCH", `/auth/users/${ids.user}`, { isActive: false });
    assert.equal((await call(E, "GET", "/protocols")).status, 401);
  });

  it("approving a verification updates the equipment and own template", async () => {
    await call(A, "POST", `/verifications/equipment/${ids.eqv}/submit`);
    assert.equal((await call(A, "POST", `/verifications/equipment/${ids.eqv}/approve`)).status, 200);
    assert.equal((await call(A, "POST", `/verifications/equipment/${ids.eqv}/submit`)).status, 409);
    const eq = (await call(A, "GET", `/equipment/${ids.eq}`)).data;
    assert.ok(eq.nextVerificationDue);
    assert.equal(eq.status, "EXPIRED");
    assert.equal((await call(A, "DELETE", `/equipment/${ids.eq}`)).status, 409);
    await call(A, "POST", `/verifications/method/${ids.mev}/submit`);
    await call(A, "POST", `/verifications/method/${ids.mev}/approve`);
    const tpl = (await call(A, "GET", "/templates")).data.find((t: any) => t.id === ids.tpl);
    assert.equal(tpl.verificationStatus, "VERIFIED");
  });

  it("keeps partial equipment updates partial", async () => {
    await call(A, "PUT", `/equipment/${ids.eq}`, { validUntil: "2099-01-01" });
    const eq = (await call(A, "GET", `/equipment/${ids.eq}`)).data;
    assert.equal(eq.name, "Tarozi");
    assert.equal(eq.status, "ACTIVE");
  });

  it("blocks suspended laboratories", async () => {
    await prisma.laboratory.update({ where: { id: labB }, data: { status: "SUSPENDED" } });
    assert.equal((await call(B, "GET", "/protocols")).status, 403);
  });
});
