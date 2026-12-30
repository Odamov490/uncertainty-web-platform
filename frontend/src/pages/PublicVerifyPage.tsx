import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Alert, labelOf } from "../components/ui";
import { publicVerifyApi } from "../services/api";

const KIND: Record<string, string> = {
  PROTOCOL: "O‘lchov noaniqligi bayonnomasi",
  EQUIPMENT_VERIFICATION: "Qurilma verifikatsiyasi",
  METHOD_VERIFICATION: "Metod verifikatsiyasi",
};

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

  const rows: Array<[string, string]> = data
    ? [
        ["Laboratoriya", data.laboratory?.name],
        ["Akkreditatsiya №", data.laboratory?.accreditationNo],
        ["Hujjat turi", KIND[data.kind] || data.kind],
        ["Raqam", data.number],
        ["Sana", data.date],
        ["Obyekt / usul", data.subject],
        ["Holat", labelOf(data.status)],
        ["Tasdiqlangan sana", data.approvedAt?.slice(0, 10)],
        ["Xulosa", labelOf(data.conclusion)],
      ]
    : [];

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <main className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h1 className="text-lg font-extrabold text-slate-900">Hujjat haqiqiyligini tekshirish</h1>
        <Alert>{error}</Alert>
        {!data && !error && <p className="text-sm text-slate-500">Tekshirilmoqda...</p>}
        {data && (
          <>
            {data.status === "APPROVED" ? (
              <Alert kind="ok">Hujjat haqiqiy va tasdiqlangan.</Alert>
            ) : (
              <Alert kind="warn">Hujjat tizimda bor, lekin hozir kuchda emas: {labelOf(data.status).toLowerCase()}.</Alert>
            )}
            <dl className="text-sm divide-y divide-slate-100">
              {rows.filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="grid grid-cols-[140px_1fr] gap-3 py-2">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold break-words">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-slate-500">Qog‘ozdagi raqam, sana va xulosani shu yerdagi bilan solishtiring.</p>
          </>
        )}
      </main>
    </div>
  );
}
