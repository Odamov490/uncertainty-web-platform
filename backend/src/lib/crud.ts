import { Router } from "express";
import type { ZodObject, ZodRawShape } from "zod";
import { type AuthRequest, labOf, logAudit, requireAuth } from "../middleware/auth";
import { canReview, canWrite, isAdmin } from "../utils/auth";
import { conflict, forbidden, notFound, route } from "./http";
import { prisma } from "./prisma";

export type Level = "write" | "review" | "admin";
export function requireLevel(req: AuthRequest, level: Level) {
  const role = req.user?.role;
  const ok = level === "admin" ? isAdmin(role) : level === "review" ? canReview(role) : canWrite(role);
  if (!ok) throw forbidden();
}

/** Short before/after summary of the fields that changed. */
export function changes(before: Record<string, any>, after: Record<string, any>) {
  const out: Record<string, { old: unknown; new: unknown }> = {};
  const short = (v: unknown) => (typeof v === "string" && v.length > 200 ? `${v.slice(0, 200)}…` : (v ?? null));
  for (const key of Object.keys(after)) {
    if (["updatedAt", "createdAt"].includes(key) || (typeof after[key] === "object" && after[key] && !(after[key] instanceof Date))) continue;
    if (String(before[key] ?? "") !== String(after[key] ?? "")) out[key] = { old: short(before[key]), new: short(after[key]) };
  }
  return out;
}

/** `?page=2&pageSize=50`; without them the first 1000 rows are returned. */
export function paging(req: AuthRequest) {
  const pageSize = Math.min(1000, Math.max(1, Number(req.query.pageSize) || 1000));
  const page = Math.max(1, Number(req.query.page) || 1);
  return { take: pageSize, skip: (page - 1) * pageSize };
}

export interface CrudOptions {
  /** Prisma delegate name. */
  model: string;
  entity: string;
  label: string;
  schema: ZodObject<ZodRawShape>;
  include?: object;
  orderBy: object | object[];
  /** Columns searched by `?q=`. */
  search?: string[];
  /** Columns that may be filtered by query, e.g. `?status=ACTIVE`. */
  filters?: string[];
  create?: Level;
  update?: Level;
  remove?: Level;
  /** Relations by id that must belong to the same laboratory: field → delegate. */
  refs?: Record<string, string>;
  /** Turns the validated body into database fields. */
  toData?: (body: any, req: AuthRequest, existing: any | null) => Promise<any> | any;
  after?: (row: any, req: AuthRequest, before: any | null) => Promise<void>;
  serialize?: (row: any, req: AuthRequest) => Promise<any> | any;
  beforeRemove?: (row: any) => Promise<void>;
}

const db = prisma as unknown as Record<string, any>;

/** A foreign or missing reference is reported instead of being linked. */
export async function assertRefs(req: AuthRequest, body: Record<string, any>, refs: Record<string, string>) {
  for (const [field, model] of Object.entries(refs)) {
    if (!body[field]) continue;
    const laboratoryId = labOf(req);
    // System templates have no laboratory and are visible to everyone.
    const scope = model === "formulaTemplate" ? { OR: [{ laboratoryId }, { laboratoryId: null }] } : { laboratoryId };
    if (!(await db[model].findFirst({ where: { id: body[field], ...scope }, select: { id: true } }))) {
      throw notFound("Bog‘langan yozuv");
    }
  }
}

/** List, read, create, update and delete for a laboratory-owned table, with audit. */
export function crudRouter(o: CrudOptions): Router {
  const router = Router();
  const table = db[o.model];
  const show = async (row: any, req: AuthRequest) => (o.serialize ? o.serialize(row, req) : row);
  const find = async (req: AuthRequest) => {
    const row = await table.findFirst({ where: { id: String(req.params.id), laboratoryId: labOf(req) }, include: o.include });
    if (!row) throw notFound(o.label);
    return row;
  };

  router.get("/", requireAuth, route<AuthRequest>(async (req, res) => {
    const where: any = { laboratoryId: labOf(req) };
    for (const f of o.filters ?? []) if (typeof req.query[f] === "string" && req.query[f]) where[f] = req.query[f];
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (q && o.search) where.OR = o.search.map((c) => ({ [c]: { contains: q, mode: "insensitive" } }));
    const [rows, total] = await Promise.all([
      table.findMany({ where, include: o.include, orderBy: o.orderBy, ...paging(req) }),
      table.count({ where }),
    ]);
    res.json({ ok: true, data: await Promise.all(rows.map((r: any) => show(r, req))), total });
  }));

  router.get("/:id", requireAuth, route<AuthRequest>(async (req, res) => {
    res.json({ ok: true, data: await show(await find(req), req) });
  }));

  const save = (created: boolean) =>
    route<AuthRequest>(async (req, res) => {
      requireLevel(req, (created ? o.create : o.update) ?? "review");
      const existing = created ? null : await find(req);
      // Defaults apply only on creation: an update changes exactly the fields it was sent.
      const parsed: any = created ? o.schema.parse(req.body) : o.schema.partial().parse(req.body);
      const body = created ? parsed : Object.fromEntries(Object.entries(parsed).filter(([k]) => k in req.body));
      await assertRefs(req, body, o.refs ?? {});
      const data = o.toData ? await o.toData(body, req, existing) : body;
      const row = created
        ? await table.create({ data: { ...data, laboratoryId: labOf(req) }, include: o.include })
        : await table.update({ where: { id: existing.id }, data, include: o.include });
      await logAudit({
        userId: req.user!.sub,
        action: created ? "CREATE" : "UPDATE",
        entityType: o.entity,
        entityId: row.id,
        details: changes(existing ?? {}, row),
      });
      await o.after?.(row, req, existing);
      res.status(created ? 201 : 200).json({ ok: true, data: await show(o.after ? await table.findUnique({ where: { id: row.id }, include: o.include }) : row, req) });
    });
  router.post("/", requireAuth, save(true));
  router.put("/:id", requireAuth, save(false));

  router.delete("/:id", requireAuth, route<AuthRequest>(async (req, res) => {
    requireLevel(req, o.remove ?? "review");
    const row = await find(req);
    await o.beforeRemove?.(row);
    try {
      await table.delete({ where: { id: row.id } });
    } catch (err: any) {
      if (err?.code === "P2003") throw conflict(`${o.label} boshqa hujjatlarda ishlatilgan, shuning uchun o‘chirib bo‘lmaydi`);
      throw err;
    }
    await logAudit({
      userId: req.user!.sub,
      action: "DELETE",
      entityType: o.entity,
      entityId: row.id,
      details: { name: row.name ?? row.number ?? row.code ?? "" },
    });
    res.json({ ok: true });
  }));
  return router;
}
