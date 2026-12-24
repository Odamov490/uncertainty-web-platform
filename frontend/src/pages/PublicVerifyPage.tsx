import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { publicVerifyApi } from "../services/api";

export function PublicVerifyPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    publicVerifyApi(token)
      .then(setData)
      .catch((err: any) => setError(err?.message || "Hujjat topilmadi"));
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white border border-slate-300 rounded-2xl shadow-lg p-6 space-y-4">
        <div className="text-center">
          <h1 className="text-lg font-extrabold text-slate-900">Hujjat haqiqiyligini tekshirish</h1>
          <p className="text-xs text-slate-500">uncertainty.s-lab.uz &middot; Ochiq QR reestri</p>
        </div>

        {error ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold text-center">
            ✖ {error}
          </div>
        ) : !data ? (
          <div className="text-center text-sm text-slate-500">Tekshirilmoqda...</div>
        ) : (
          <div className="space-y-3 text-sm">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold text-center">
              ✔ Hujjat tizimda mavjud
            </div>
            <table className="w-full border border-slate-200 text-xs">
              <tbody>
                <tr className="border-b">
                  <th className="p-2 text-left bg-slate-50 w-1/3">Turi</th>
                  <td className="p-2 font-mono">{data.kind}</td>
                </tr>
                <tr className="border-b">
                  <th className="p-2 text-left bg-slate-50">Raqam</th>
                  <td className="p-2 font-mono font-bold">{data.number}</td>
                </tr>
                <tr className="border-b">
                  <th className="p-2 text-left bg-slate-50">Sana</th>
                  <td className="p-2">{data.date}</td>
                </tr>
                <tr className="border-b">
                  <th className="p-2 text-left bg-slate-50">Obyekt / usul</th>
                  <td className="p-2">{data.subject}</td>
                </tr>
                <tr className="border-b">
                  <th className="p-2 text-left bg-slate-50">Holat</th>
                  <td className="p-2 font-bold">{data.status}</td>
                </tr>
                <tr>
                  <th className="p-2 text-left bg-slate-50">Xulosa</th>
                  <td className="p-2 font-extrabold">{data.conclusion}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
