import { fmt } from "@shared/index";
import { reportTable } from "./ReportSheet";
import { labelOf } from "./ui";

export function EquipmentResult({ type, result }: { type: string; result: any }) {
  if (!result) return null;
  if (type === "COMPARISON") {
    return (
      <table className={reportTable}>
        <thead><tr><th>Ko‘rsatkich</th><th>Qiymat</th><th>Mezon</th><th>Baho</th></tr></thead>
        <tbody className="text-center">
          {result.en !== null && <tr><td>En</td><td className="font-mono">{fmt(result.en, 3)}</td><td>|En| ≤ 1</td><td className="font-bold">{labelOf(result.enStatus)}</td></tr>}
          {result.z !== null && <tr><td>z</td><td className="font-mono">{fmt(result.z, 3)}</td><td>|z| ≤ 2</td><td className="font-bold">{labelOf(result.zStatus)}</td></tr>}
        </tbody>
      </table>
    );
  }
  const withP = result.rule === "ILAC_G8";
  return (
    <div className="overflow-x-auto">
      <table className={reportTable}>
        <thead>
          <tr><th>Nominal</th><th>n</th><th>O‘rtacha</th><th>Xatolik E</th><th>u_c</th><th>k</th><th>U</th><th>MPE</th>{withP && <th>P, %</th>}<th>Baho</th></tr>
        </thead>
        <tbody className="text-center font-mono">
          {result.points.map((p: any, i: number) => (
            <tr key={i}>
              <td>{p.nominal}</td><td>{p.n}</td><td>{fmt(p.mean, 4)}</td><td>{fmt(p.error, 4)}</td><td>{fmt(p.uC, 4)}</td>
              <td>{fmt(p.k, 2)}</td><td>{fmt(p.U, 4)}</td><td>±{fmt(p.mpeAbs, 4)}</td>{withP && <td>{fmt(p.probabilityWithinMpe, 1)}</td>}
              <td className="font-sans font-bold">{labelOf(p.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
