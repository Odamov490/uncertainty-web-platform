import { Pencil, Plus, Trash2 } from "lucide-react";
import React, { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { FormDialog, type FormField, ResourceTable } from "../components/ResourcePage";
import { Alert, Badge, Button, Card, DataTable, EmptyState, Field, Input, Page, Select, Tabs, ask } from "../components/ui/index";
import { useCan } from "../context/AuthContext";
import { t } from "../i18n/uz";
import { api } from "../lib/api";
import { date, dateTime, nowLocal, num, plain, toNumber } from "../lib/format";
import { useApi } from "../lib/useApi";
import { useSave } from "../lib/useSave";

const T = t.environment;
type Kind = "temperature" | "humidity";
const LIMITS: Record<Kind, [string, string, string]> = { temperature: ["tempMin", "tempMax", "°C"], humidity: ["humidityMin", "humidityMax", "%"] };
const rangeText = (l: any, kind: Kind) => {
  const [lo, hi, unit] = LIMITS[kind];
  return l[lo] == null && l[hi] == null ? "" : `${plain(l[lo]) || "…"}–${plain(l[hi]) || "…"} ${unit}`;
};
const outside = (l: any, kind: Kind, v: number | null) => v !== null && ((l[LIMITS[kind][0]] != null && v < l[LIMITS[kind][0]]) || (l[LIMITS[kind][1]] != null && v > l[LIMITS[kind][1]]));
const RangeBadge = ({ out }: { out: boolean }) => <Badge tone={out ? "bad" : "ok"}>{out ? T.out : T.inRange}</Badge>;

function RoomChart({ rows, room, kind }: { rows: any[]; room: any; kind: Kind }) {
  const [loKey, hiKey, unit] = LIMITS[kind];
  const [lo, hi] = [room[loKey] as number | null, room[hiKey] as number | null];
  const data = rows.filter((r) => r[kind] !== null).map((r) => ({ x: Date.parse(r.measuredAt), y: r[kind], out: outside(room, kind, r[kind]) })).sort((a, b) => a.x - b.x);
  const c = (n: string) => `rgb(var(--${n}))`;
  if (data.length < 2) return <Card title={T[kind]}><p className="py-6 text-center text-sm text-muted">{T.needTwo}</p></Card>;
  const values = [...data.map((d) => d.y), ...[lo, hi].filter((x): x is number => x !== null)];
  const pad = Math.max(1, (Math.max(...values) - Math.min(...values)) * 0.1);
  return (
    <Card title={T[kind]}>
      <div className="h-64" role="img" aria-label={`${T[kind]}, ${room.name}`}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={c("line")} strokeOpacity={0.5} />
            {lo !== null && hi !== null && <ReferenceArea y1={lo} y2={hi} fill={c("ok")} fillOpacity={0.07} />}
            {[lo, hi].map((y, i) => y !== null && <ReferenceLine key={i} y={y} stroke={c("warn")} strokeDasharray="4 4" />)}
            <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(v) => date(new Date(v)).slice(0, 5)} tick={{ fill: c("muted"), fontSize: 11 }} stroke={c("line")} tickLine={false} minTickGap={32} />
            <YAxis domain={[Math.min(...values) - pad, Math.max(...values) + pad]} tickFormatter={(v) => num(v, 0)} tick={{ fill: c("muted"), fontSize: 11 }} stroke={c("line")} tickLine={false} width={40} />
            <Tooltip cursor={{ stroke: c("muted"), strokeDasharray: "3 3" }} content={({ active, payload }) => { const p = active && payload?.[0]?.payload; return p ? <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"><div className="font-mono text-sm font-semibold">{plain(p.y)} {unit}</div><div className="text-muted">{dateTime(new Date(p.x))}</div>{p.out && <div className="font-semibold text-bad">{T.out}</div>}</div> : null; }} />
            <Line dataKey="y" stroke={c("primary")} strokeWidth={2} isAnimationActive={false} activeDot={{ r: 6 }} dot={({ cx, cy, payload, index }: any) => (payload.out ? <circle key={index} cx={cx} cy={cy} r={5} fill={c("bad")} stroke={c("surface")} strokeWidth={2} /> : <circle key={index} cx={cx} cy={cy} r={data.length > 40 ? 0 : 3.5} fill={c("primary")} />)} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function QuickForm({ rooms, room, onRoom, onSaved }: { rooms: any[]; room: string; onRoom: (id: string) => void; onSaved: () => void }) {
  const [f, setF] = useState({ measuredAt: nowLocal(), temperature: "", humidity: "", notes: "" });
  const { busy, save } = useSave();
  const chosen = rooms.find((r) => r.id === room) ?? rooms[0];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const read = (s: string) => {
      const n = toNumber(s);
      if (s.trim() && n === null) throw new Error(t.common.notNumber);
      return n;
    };
    let saved: any;
    if (await save(async () => { saved = await api.post("/environment-logs", { locationId: chosen.id, measuredAt: new Date(f.measuredAt).toISOString(), temperature: read(f.temperature), humidity: read(f.humidity), notes: f.notes }); })) {
      if (saved.outOfRange) toast.warning(T.outToast);
      setF({ measuredAt: nowLocal(), temperature: "", humidity: "", notes: "" });
      onSaved();
    }
  };
  const input = (k: keyof typeof f, label: string, props: object = {}) => <Field label={label}><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></Field>;
  return (
    <Card title={T.quick}>
      <form onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_200px_130px_130px_1fr_auto]">
        <Field label={T.room}><Select value={chosen.id} onChange={(e) => onRoom(e.target.value)} options={rooms.map((r) => ({ value: r.id, label: r.name }))} /></Field>
        {input("measuredAt", T.time, { type: "datetime-local" })}{input("temperature", T.temperature, { inputMode: "decimal", className: "font-mono", placeholder: rangeText(chosen, "temperature") })}{input("humidity", T.humidity, { inputMode: "decimal", className: "font-mono", placeholder: rangeText(chosen, "humidity") })}{input("notes", t.common.notes)}
        <Button type="submit" variant="primary" loading={busy}>{t.common.save}</Button>
      </form>
    </Card>
  );
}

export default function EnvironmentPage() {
  const can = useCan();
  const { data: rooms, reload: reloadRooms } = useApi<any[]>("/locations");
  const { data, error, loading, reload } = useApi<any[]>("/environment-logs");
  const [room, setRoom] = useState("");
  const [entry, setEntry] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [adding, setAdding] = useState(false);
  const rows = useMemo(() => data?.filter((r) => !room || r.locationId === room) ?? null, [data, room]);
  const chartRoom = rooms?.find((r) => r.id === room) ?? rooms?.[0];
  const daily = useMemo(() => {
    const groups = new Map<string, any>();
    for (const r of rows ?? []) {
      const day = new Date(r.measuredAt).toLocaleDateString("sv-SE");
      const key = `${day}|${r.locationId}`;
      const g = groups.get(key) ?? { id: key, day, location: r.location, logs: [] };
      g.logs.push(r);
      groups.set(key, g);
    }
    return [...groups.values()].sort((a, b) => b.day.localeCompare(a.day));
  }, [rows]);
  const span = (logs: any[], kind: Kind) => {
    const v = logs.map((l) => l[kind]).filter((x) => x !== null);
    return v.length ? `${plain(Math.min(...v))} … ${plain(Math.max(...v))}` : "";
  };
  const remove = async (r: any) => {
    if ((await ask({ title: t.common.deleteTitle, body: t.common.deleteBody, confirm: t.common.delete, danger: true })) === null) return;
    await api.del(`/environment-logs/${r.id}`).then(() => { toast.success(t.common.deleted); reload(); }, (e) => toast.error(e.message));
  };
  const cell = (kind: Kind) => (r: any) => (r[kind] === null ? "—" : <span className={outside(r.location, kind, r[kind]) ? "font-semibold text-bad" : undefined}>{plain(r[kind])}</span>);
  const roomFields: FormField[] = [{ key: "name", label: t.common.name, required: true, wide: true }, { key: "tempMin", label: T.tempMin, type: "number" }, { key: "tempMax", label: T.tempMax, type: "number" }, { key: "humidityMin", label: T.humidityMin, type: "number" }, { key: "humidityMax", label: T.humidityMax, type: "number" }, { key: "notes", label: t.common.notes, type: "textarea" }];
  const roomFilter = rooms && rooms.length > 0 && <Select aria-label={T.room} className="w-auto" value={room} onChange={(e) => setRoom(e.target.value)} placeholder={`${T.room}: ${t.common.all.toLowerCase()}`} options={rooms.map((r) => ({ value: r.id, label: r.name }))} />;
  return (
    <Page title={T.title} lead={T.lead}>
      {rooms && !rooms.length && <Alert tone="info">{T.noRooms}</Alert>}
      {can.write && rooms && rooms.length > 0 && <QuickForm rooms={rooms} room={entry} onRoom={setEntry} onSaved={reload} />}
      <Tabs tabs={[
        { value: "journal", label: T.journal, content: <DataTable
          rows={rows} error={error} loading={loading} onRetry={reload} exportName={T.title} toolbar={roomFilter} empty={{ title: T.empty, hint: T.emptyHint }}
          columns={[{ header: T.time, value: (r) => r.measuredAt, cell: (r) => dateTime(r.measuredAt), mono: true }, { header: T.room, value: (r) => r.location.name, cell: (r) => <span className="font-medium">{r.location.name}</span> }, { header: T.temperature, value: (r) => r.temperature, cell: cell("temperature"), mono: true }, { header: T.humidity, value: (r) => r.humidity, cell: cell("humidity"), mono: true }, { header: T.state, value: (r) => (r.outOfRange ? T.out : T.inRange), cell: (r) => <RangeBadge out={r.outOfRange} /> }, { header: t.common.notes, value: (r) => r.notes }]}
          actions={can.review ? (r) => <><Button variant="ghost" size="icon" aria-label={t.common.edit} onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label={t.common.delete} onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></Button></> : undefined}
        /> },
        { value: "charts", label: T.charts, content: chartRoom ? <div className="space-y-4"><Select aria-label={T.room} className="w-auto" value={chartRoom.id} onChange={(e) => setRoom(e.target.value)} options={rooms!.map((r) => ({ value: r.id, label: r.name }))} /><div className="grid gap-4 lg:grid-cols-2">{(["temperature", "humidity"] as const).map((k) => <RoomChart key={k} kind={k} room={chartRoom} rows={(data ?? []).filter((r) => r.locationId === chartRoom.id)} />)}</div></div> : <EmptyState title={T.emptyRooms} /> },
        { value: "daily", label: T.daily, content: <DataTable rows={data && daily} loading={loading} error={error} searchable={false} exportName={`${T.title} (${T.daily})`} toolbar={roomFilter} empty={{ title: T.empty }} columns={[{ header: t.common.date, value: (g) => g.day, cell: (g) => date(g.day), mono: true }, { header: T.room, value: (g) => g.location.name, cell: (g) => <span className="font-medium">{g.location.name}</span> }, { header: T.temperature, value: (g) => span(g.logs, "temperature"), mono: true }, { header: T.humidity, value: (g) => span(g.logs, "humidity"), mono: true }, { header: T.count, value: (g) => g.logs.length, mono: true }, { header: T.state, value: (g) => (g.logs.some((l: any) => l.outOfRange) ? T.out : T.inRange), cell: (g) => <RangeBadge out={g.logs.some((l: any) => l.outOfRange)} /> }]} /> },
        { value: "rooms", label: T.rooms, content: <div className="space-y-3">
          {can.review && rooms && rooms.length > 0 && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>{T.addRoom}</Button>}
          <ResourceTable<any> path="/locations" adding={adding} setAdding={setAdding} onLoaded={(r) => r && r.length !== rooms?.length && reloadRooms()} fields={roomFields} texts={{ add: T.addRoom, editTitle: T.editRoom, empty: T.emptyRooms, emptyHint: T.emptyRoomsHint }} can={{ create: can.review, edit: can.review, remove: can.review }}
            columns={[{ header: t.common.name, value: (l) => l.name, cell: (l) => <span className="font-medium">{l.name}</span> }, { header: T.temperature, value: (l) => rangeText(l, "temperature") || T.noLimits, mono: true }, { header: T.humidity, value: (l) => rangeText(l, "humidity") || T.noLimits, mono: true }, { header: T.equipmentCount, value: (l) => l._count.equipment, mono: true }]} />
        </div> },
      ]} />
      {editing && <FormDialog title={T.editTitle} row={editing} onClose={() => setEditing(null)} fields={[{ key: "locationId", label: T.room, type: "select", required: true, initial: " ", options: (rooms ?? []).map((r) => ({ value: r.id, label: r.name })) }, { key: "measuredAt", label: T.time, type: "datetime", required: true }, { key: "temperature", label: T.temperature, type: "number" }, { key: "humidity", label: T.humidity, type: "number" }, { key: "notes", label: t.common.notes, type: "textarea" }]} onSave={async (b) => { await api.put(`/environment-logs/${editing.id}`, b); toast.success(t.common.saved); reload(); }} />}
    </Page>
  );
}
