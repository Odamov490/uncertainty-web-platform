import { num } from "../lib/format";
import { ticks } from "../lib/ticks";

const label = (v: number, all: number[]) => num(v, Math.min(8, Math.max(0, -Math.floor(Math.log10(Math.abs(all[1] - all[0] || 1)) + 1e-9))));

/** Points with an optional straight line. Plain SVG, so the same drawing also works on paper. */
export function XYPlot({ points, line, title, height = 220 }: { points: Array<{ x: number; y: number }>; line?: (x: number) => number; title: string; height?: number }) {
  const W = 480, L = 64, R = 12, T = 12, B = 28;
  const xs = points.map((p) => p.x);
  const ends = [Math.min(...xs), Math.max(...xs)];
  const ys = [...points.map((p) => p.y), ...(line ? ends.map(line) : [])];
  const pad = (a: number, b: number) => (b - a || Math.abs(a) || 1) * 0.08;
  const [x0, x1] = [ends[0] - pad(ends[0], ends[1]), ends[1] + pad(ends[0], ends[1])];
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  const [y0, y1] = [lo - pad(lo, hi), hi + pad(lo, hi)];
  const X = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v: number) => height - B - ((v - y0) / (y1 - y0)) * (height - T - B);
  const [tx, ty] = [ticks(x0, x1), ticks(y0, y1)];
  return (
    <figure className="min-w-0 break-inside-avoid">
      <figcaption className="mb-1 text-sm font-medium">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={title}>
        <g className="stroke-line" strokeWidth="1">{ty.map((v) => <line key={v} x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} />)}</g>
        <g className="fill-muted" fontSize="11">
          {ty.map((v) => <text key={v} x={L - 8} y={Y(v)} dy="0.35em" textAnchor="end">{label(v, ty)}</text>)}
          {tx.map((v) => <text key={v} x={X(v)} y={height - 8} textAnchor="middle">{label(v, tx)}</text>)}
        </g>
        {line && <line x1={X(ends[0])} y1={Y(line(ends[0]))} x2={X(ends[1])} y2={Y(line(ends[1]))} className="stroke-muted" strokeWidth="2" />}
        {points.map((p, i) => (
          <g key={i}><circle cx={X(p.x)} cy={Y(p.y)} r="4.5" className="fill-primary stroke-surface" strokeWidth="2" /><circle cx={X(p.x)} cy={Y(p.y)} r="14" fill="transparent"><title>{`${num(p.x, 4)}; ${num(p.y, 5)}`}</title></circle></g>
        ))}
      </svg>
    </figure>
  );
}
