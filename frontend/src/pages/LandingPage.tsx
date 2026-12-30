import { useMemo } from "react";
import { Link } from "react-router-dom";
import { FORMULA_PRESETS, calculateGum, fmt, parseNum } from "@shared/index";
import { BudgetBars } from "../components/UncertaintyAnalysis";
import { Badge } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const MODULES = [
  {
    title: "O‘lchov noaniqligi",
    text: "Formulani yozasiz, o‘lchashlarni kiritasiz. A va B turi, sezgirlik koeffitsientlari, korrelyatsiya va kengaytirilgan noaniqlik darhol chiqadi. Natijani Monte-Karlo usuli bilan tekshirish mumkin.",
    std: "ISO/IEC Guide 98-3, JCGM 101",
  },
  {
    title: "Metod verifikatsiyasi",
    text: "Takrorlanuvchanlik, oraliq aniqlik, to‘g‘rilik, chiziqlilik, LOD va LOQ. Qaysi bloklar kerak bo‘lsa, faqat o‘shalarini to‘ldirasiz.",
    std: "ISO 5725, ISO 11352, Nordtest TR 537",
  },
  {
    title: "Qurilma verifikatsiyasi",
    text: "Ko‘p nuqtali tekshiruv, himoya polosasi va etalon bilan taqqoslash. Yaroqsiz deb topilgan uskuna tasdiqlangach bloklanadi.",
    std: "ILAC-G8:09/2019",
  },
  {
    title: "Uskunalar reestri",
    text: "Seriya raqami, kalibrlash sertifikati, amal qilish muddati va har bir uskunaning tekshiruv tarixi.",
    std: "ISO/IEC 17025, 6.4-band",
  },
  {
    title: "Nazorat kartalari",
    text: "Shewhart kartasi siljish va dreyfni o‘zi topadi va qaysi nuqtada boshlanganini ko‘rsatadi.",
    std: "ISO/IEC 17025, 7.7-band",
  },
  {
    title: "Malaka sinovlari",
    text: "Laboratoriyalararo taqqoslash natijalari z, z′ va En bo‘yicha baholanadi, tuzatuvchi choralar yozib boriladi.",
    std: "ISO 13528",
  },
];

const STEPS = [
  ["Kabinet oching", "Laboratoriya nomi va qisqa kodini kiritasiz. Hujjat raqamlari shu kod bilan boshlanadi."],
  ["Xodimlarni qo‘shing", "Ijrochi hisoblaydi, metrolog tasdiqlaydi, kuzatuvchi faqat o‘qiydi."],
  ["Hujjatni chiqaring", "Tasdiqlangan bayonnoma qulflanadi. Undagi QR-kod orqali istalgan kishi haqiqiyligini tekshiradi."],
];

export function LandingPage() {
  const { user } = useAuth();
  const sample = useMemo(() => {
    const p = FORMULA_PRESETS[0];
    return calculateGum({
      resultSymbol: p.resultSymbol,
      resultUnit: p.resultUnit,
      formula: p.formula,
      variables: p.variables,
      meta: Object.fromEntries(
        p.variables.map((v) => [v, { ...p.meta[v], U: parseNum(p.meta[v].U), k: parseNum(p.meta[v].k) }])
      ),
      rows: p.rows.map((r) => Object.fromEntries(p.variables.map((v) => [v, parseNum(r[v])]))),
      correlations: p.correlations,
      normMin: parseNum(p.normMin),
      normMax: parseNum(p.normMax),
    });
  }, []);

  const cta = user ? { to: "/dashboard", label: "Kabinetga o‘tish" } : { to: "/register", label: "Laboratoriya kabinetini ochish" };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="font-extrabold text-lg text-[#0d3560]">SLM Noaniqlik</Link>
          <nav className="flex items-center gap-5 text-sm font-semibold">
            <a href="/kalkulyator.html" className="hidden sm:inline text-slate-600 hover:text-slate-900">Bepul kalkulyator</a>
            {user ? (
              <Link to="/dashboard" className="text-[#0d3560] hover:underline">Kabinet</Link>
            ) : (
              <Link to="/login" className="text-[#0d3560] hover:underline">Kirish</Link>
            )}
          </nav>
        </div>
      </header>

      <main>
        <section className="bg-[#0b2d52] text-white">
          <div className="max-w-6xl mx-auto px-5 py-16 lg:py-20 grid lg:grid-cols-[1.1fr_1fr] gap-12 items-center">
            <div className="space-y-6">
              <h1 className="text-3xl sm:text-[42px] leading-[1.12] font-extrabold tracking-tight [text-wrap:balance]">
                Laboratoriyangizning noaniqlik va verifikatsiya ishlari bitta kabinetda
              </h1>
              <p className="text-lg text-sky-100/90 max-w-[52ch]">
                Sinov va kalibrlash laboratoriyalari uchun. Hisoblash, tasdiqlash va bosma bayonnoma — har bir laboratoriyaning ma’lumotlari faqat o‘ziga ko‘rinadi.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to={cta.to} className="px-5 py-3 rounded-lg bg-white text-[#0b2d52] font-bold hover:bg-sky-50">{cta.label}</Link>
                <a href="/kalkulyator.html" className="px-5 py-3 rounded-lg border border-white/40 font-bold hover:bg-white/10">Ro‘yxatdan o‘tmasdan hisoblash</a>
              </div>
            </div>

            <figure className="bg-white text-slate-900 rounded-xl p-6 space-y-5">
              <figcaption className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold">Namuna hisob</div>
                  <div className="text-xs text-slate-500">GOST 15588-2014, X = F·1000 / (l·b)</div>
                </div>
                <Badge code={sample.decision.status} />
              </figcaption>
              <div className="font-mono text-2xl sm:text-3xl font-bold">
                {fmt(sample.y, sample.decimals)} ± {fmt(sample.U, sample.decimals)}{" "}
                <span className="text-base text-slate-500">{sample.resultUnit}</span>
              </div>
              <div className="text-xs text-slate-600 font-mono">
                u_c = {fmt(sample.uC, 4)} · k = {fmt(sample.k, 2)} · talab: {sample.decision.normMin}–{sample.decision.normMax}
              </div>
              <div className="border-t border-slate-200 pt-4">
                <div className="text-xs font-semibold text-slate-600 mb-2">Noaniqlik byudjeti</div>
                <BudgetBars result={sample} />
              </div>
            </figure>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-5 py-16">
          <h2 className="text-2xl font-extrabold mb-8">Kabinetda nimalar bor</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-9">
            {MODULES.map((m) => (
              <div key={m.title} className="border-t-2 border-[#0d3560] pt-4">
                <h3 className="font-bold text-lg">{m.title}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{m.text}</p>
                <p className="text-xs text-slate-500 mt-3">{m.std}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-slate-50 border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-5 py-16">
            <h2 className="text-2xl font-extrabold mb-8">Ish tartibi</h2>
            <ol className="grid md:grid-cols-3 gap-10">
              {STEPS.map(([title, text], i) => (
                <li key={title}>
                  <div className="font-mono text-sm text-sky-800 font-bold">{i + 1}</div>
                  <h3 className="font-bold mt-1">{title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{text}</p>
                </li>
              ))}
            </ol>
            <Link to={cta.to} className="inline-block mt-10 px-5 py-3 rounded-lg bg-[#0d3560] text-white font-bold hover:bg-[#124678]">{cta.label}</Link>
          </div>
        </section>
      </main>

      <footer className="max-w-6xl mx-auto px-5 py-8 text-sm text-slate-500 flex justify-between flex-wrap gap-3">
        <span>SLM Noaniqlik va verifikatsiya platformasi</span>
        <a href="/kalkulyator.html" className="hover:underline">Bepul kalkulyator</a>
      </footer>
    </div>
  );
}
