import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Badge, Page } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { createProtocolApi, listTemplatesApi } from "../services/api";
import type { FormulaTemplateItem } from "../types/platform";

export function NewProtocolPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<FormulaTemplateItem[]>([]);
  const [withSample, setWithSample] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listTemplatesApi().then(setTemplates).catch((e) => setError(e.message));
  }, []);

  const create = async (t: FormulaTemplateItem | null) => {
    setBusy(true);
    setError("");
    const variables = t?.variables ?? ["x", "y"];
    const blankRows = Array.from({ length: 3 }, () => Object.fromEntries(variables.map((v) => [v, ""])));
    try {
      const created = await createProtocolApi({
        date: new Date().toLocaleDateString("sv-SE"),
        normStd: t?.normStd ?? "",
        methodStd: t?.methodStd ?? "",
        resultSymbol: t?.resultSymbol ?? "X",
        resultUnit: t?.resultUnit ?? "",
        formula: t?.formula ?? "x/y",
        variables,
        meta: t?.defaultMeta ?? {},
        equipment: withSample ? (t?.defaultEquipment ?? []) : [],
        rows: withSample && t?.defaultRows.length ? t.defaultRows : blankRows,
        correlations: t?.defaultCorrelations ?? [],
        executors: user ? [{ cat: user.category, name: user.fullName }] : [],
        normMin: t?.normMin ?? "",
        normMax: t?.normMax ?? "",
      });
      navigate(`/protocols/${created.id}`, { replace: true });
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  const card = "text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-sky-700 disabled:opacity-60 space-y-2";
  return (
    <Page title="Yangi hisoblash" lead="Usul shablonini tanlang yoki formulani noldan yozing.">
      <Alert>{error}</Alert>
      <label className="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" checked={withSample} onChange={(e) => setWithSample(e.target.checked)} />
        Shablondagi namuna o‘lchashlar va uskunalar bilan ochish (o‘rganish uchun)
      </label>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button type="button" disabled={busy} onClick={() => create(null)} className={card}>
          <div className="font-bold">Noldan boshlash</div>
          <p className="text-sm text-slate-500">O‘z formulangiz va kattaliklaringiz</p>
        </button>
        {templates.map((t) => (
          <button key={t.id} type="button" disabled={busy} onClick={() => create(t)} className={card}>
            <div className="flex justify-between gap-2">
              <span className="font-bold">{t.name}</span>
              {t.verificationStatus === "VERIFIED" && <Badge code="VERIFIED" />}
            </div>
            <div className="font-mono text-sm text-sky-900 break-all">{t.resultSymbol} = {t.formula}</div>
            <p className="text-sm text-slate-500">{t.description || t.methodStd}</p>
          </button>
        ))}
      </div>
    </Page>
  );
}
