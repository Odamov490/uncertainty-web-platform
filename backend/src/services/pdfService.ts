import PDFDocument from "pdfkit";
import {
  EquipmentItem,
  GumCalculationResult,
  fmt,
  sortExecutors,
} from "../../../shared/src/index";

export interface PdfProtocolData {
  laboratory: { name: string; accreditationNo: string; address: string; phone: string };
  version: number;
  code: string;
  date: string;
  product: string;
  normStd: string;
  methodStd: string;
  status: string;
  resultSymbol: string;
  resultUnit: string;
  formula: string;
  variables: string[];
  meta: Record<string, { unit?: string; U?: string | number; k?: string | number; mode?: string }>;
  equipment: EquipmentItem[];
  rows: Array<Record<string, string | number>>;
  normMin: string;
  normMax: string;
  executors: Array<{ category: string; name: string }>;
  lastResult: GumCalculationResult | null;
}

const safePdfText = (input: unknown): string => String(input ?? "");

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "qoralama",
  REVIEW: "tekshiruvda",
  APPROVED: "tasdiqlangan",
  ARCHIVED: "arxiv",
  CANCELLED: "bekor qilingan",
};

const FONT = require.resolve("dejavu-fonts-ttf/ttf/DejaVuSansCondensed.ttf");
const FONT_BOLD = require.resolve("dejavu-fonts-ttf/ttf/DejaVuSansCondensed-Bold.ttf");

export function generateProtocolPdfBuffer(data: PdfProtocolData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      info: {
        Title: `Bayonnoma ${data.code}`,
        Author: "SLM Noaniqlik platformasi",
      },
    });

    doc.registerFont("Regular", FONT);
    doc.registerFont("Bold", FONT_BOLD);

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const left = doc.page.margins.left;

    // Header
    const lab = data.laboratory;
    doc.font("Bold").fontSize(11).fillColor("#0f172a").text(lab.name, { align: "center" });
    const labLine = [
      lab.accreditationNo && `Akkreditatsiya № ${lab.accreditationNo}`,
      lab.address,
      lab.phone,
    ]
      .filter(Boolean)
      .join("  |  ");
    if (labLine) doc.font("Regular").fontSize(8).fillColor("#475569").text(labLine, { align: "center" });
    doc.moveDown(0.8);
    const titleY = doc.y;
    doc.rect(left, titleY, pageWidth, 44).fillAndStroke("#f8fafc", "#0f172a");
    doc
      .fillColor("#0f172a")
      .font("Bold")
      .fontSize(14)
      .text("O'LCHOV NOANIQLIGI BAYONNOMASI", left, titleY + 7, {
        width: pageWidth,
        align: "center",
      });
    doc
      .font("Regular")
      .fontSize(8.5)
      .fillColor("#475569")
      .text("ISO/IEC Guide 98-3:2008 va ILAC-G8:09/2019 asosida shakllantirilgan", left, doc.y + 2, {
        width: pageWidth,
        align: "center",
      });

    doc.y = titleY + 54;

    // Metadata table
    const drawKvRow = (label: string, value: string) => {
      const y = doc.y;
      const lw = 180;
      const vw = pageWidth - lw;
      doc.rect(left, y, lw, 20).fillAndStroke("#f1f5f9", "#334155");
      doc.rect(left + lw, y, vw, 20).fillAndStroke("#ffffff", "#334155");
      doc.fillColor("#0f172a").font("Bold").fontSize(8.5).text(safePdfText(label), left + 6, y + 6, { width: lw - 12 });
      doc.font("Regular").text(safePdfText(value || "-"), left + lw + 6, y + 6, { width: vw - 12 });
      doc.y = y + 20;
    };

    drawKvRow("Bayonnoma raqami / holati", `${data.code}, ${data.version}-versiya (${STATUS_LABEL[data.status] ?? data.status})`);
    drawKvRow("Sana", data.date);
    drawKvRow("Mahsulot nomi", data.product);
    drawKvRow("Norma standarti", data.normStd);
    drawKvRow("Sinov uslubi / metodi", data.methodStd);
    drawKvRow("Matematik model", `${data.resultSymbol} = ${data.formula} (${data.resultUnit})`);

    const sectionTitle = (title: string) => {
      doc.moveDown(0.9);
      const y = doc.y;
      doc.rect(left, y, 4, 14).fill("#0284c7");
      doc
        .fillColor("#0f172a")
        .font("Bold")
        .fontSize(10)
        .text(safePdfText(title), left + 10, y + 2);
      doc.y = y + 20;
    };

    // 1. Equipment
    sectionTitle("1. Foydalanilgan o'lchov uskunalari");
    const drawTable = (headers: string[], widths: number[], rows: string[][]) => {
      let y = doc.y;
      const rowH = 18;
      let x = left;
      headers.forEach((h, i) => {
        doc.rect(x, y, widths[i], rowH).fillAndStroke("#f1f5f9", "#334155");
        doc.fillColor("#0f172a").font("Bold").fontSize(7.5).text(safePdfText(h), x + 4, y + 5, {
          width: widths[i] - 8,
          align: "center",
        });
        x += widths[i];
      });
      y += rowH;
      if (!rows.length) {
        doc.rect(left, y, pageWidth, rowH).stroke("#334155");
        doc.font("Regular").fontSize(7.5).text("Kiritilmagan", left, y + 5, { width: pageWidth, align: "center" });
        y += rowH;
      } else {
        for (const r of rows) {
          if (y + rowH > doc.page.height - 55) {
            doc.addPage();
            y = doc.page.margins.top;
          }
          x = left;
          r.forEach((cell, i) => {
            doc.rect(x, y, widths[i], rowH).stroke("#334155");
            doc.fillColor("#0f172a").font("Regular").fontSize(7.5).text(safePdfText(cell), x + 4, y + 5, {
              width: widths[i] - 8,
              align: i === 0 ? "center" : "left",
            });
            x += widths[i];
          });
          y += rowH;
        }
      }
      doc.y = y;
    };

    drawTable(
      ["No", "Param", "Uskuna nomi", "Diapazon", "Birlik", "Xatolik"],
      [30, 50, pageWidth - 265, 65, 50, 70],
      data.equipment.map((eq, i) => [
        String(i + 1),
        eq.param,
        eq.name,
        eq.range || "-",
        eq.unit || "-",
        `${eq.error} ${eq.mode === "pct" ? "%" : eq.unit || "abs"}`,
      ])
    );

    // 2. Measurements
    sectionTitle("2. Kirish o'lchashlari");
    const measCount = Math.max(1, data.variables.length);
    const measW = (pageWidth - 34) / measCount;
    drawTable(
      ["No", ...data.variables.map((v) => `${v} (${data.meta[v]?.unit || ""})`)],
      [34, ...data.variables.map(() => measW)],
      data.rows.map((r, idx) => [
        String(idx + 1),
        ...data.variables.map((v) => String(r[v] ?? "")),
      ])
    );

    // 3. Calculation Results
    sectionTitle("3. Noaniqlik hisoblash natijalari (ISO/IEC Guide 98-3)");
    if (data.lastResult) {
      const res = data.lastResult;
      const dec = res.decimals ?? 4;
      const dDec = res.detailDecimals ?? Math.min(8, Math.max(dec + 1, 4));
      const labelW = 140;
      const valW = (pageWidth - labelW) / Math.max(1, data.variables.length);

      drawTable(
        ["Ko'rsatkich", ...data.variables],
        [labelW, ...data.variables.map(() => valW)],
        [
          ["O'rtacha (X_ort)", ...data.variables.map((v) => fmt(res.stats[v]?.mean ?? NaN, dDec))],
          ["n", ...data.variables.map((v) => String(res.stats[v]?.n ?? 0))],
          ["u_A", ...data.variables.map((v) => fmt(res.stats[v]?.uA ?? NaN, dDec + 1))],
          ["u_B = U/k", ...data.variables.map((v) => fmt(res.stats[v]?.uB ?? NaN, dDec + 1))],
          ["u_i", ...data.variables.map((v) => fmt(res.stats[v]?.ui ?? NaN, dDec + 1))],
          ["Sezgirlik (c_i)", ...data.variables.map((v) => fmt(res.stats[v]?.ci ?? NaN, 4))],
          ["Hissa |c_i * u_i|", ...data.variables.map((v) => fmt(res.stats[v]?.contribution ?? NaN, dDec + 1))],
        ]
      );

      doc.moveDown(0.5);
      const boxY = doc.y;
      doc.rect(left, boxY, pageWidth, 34).fillAndStroke("#dcfce7", "#16a34a");
      doc
        .fillColor("#14532d")
        .font("Bold")
        .fontSize(12)
        .text(
          safePdfText(
            `Sinov natijasi: ${res.resultSymbol} = ${fmt(res.y, dec)} ± ${fmt(res.U, dec)} ${res.resultUnit}`
          ),
          left + 12,
          boxY + 10,
          { width: pageWidth - 24 }
        );
      doc.y = boxY + 42;

      doc
        .font("Regular")
        .fontSize(8.5)
        .fillColor("#0f172a")
        .text(
          safePdfText(
            `${({ legacy: "Rejim: legacy (eski kalkulyator)", table_g1: "Rejim: GUM, k — G.1-jadval", student_t: "Rejim: GUM, k — Student t" } as Record<string, string>)[res.coverageMethod] ?? "Rejim: GUM, k — G.1-jadval"}   |   u_c(y) = ${fmt(res.uC, dDec + 1)} ${res.resultUnit}   |   ν_eff = ${Number.isFinite(res.veff) ? fmt(res.veff, 2) : "∞"}   |   k = ${fmt(res.k, 2)} (P = ${res.coverageProbability}%)   |   U = ${fmt(res.U, dDec + 1)} ${res.resultUnit}`
          ),
          left,
          doc.y
        );

      // Correlation summary
      if (res.correlationDetails.length) {
        doc.moveDown(0.4);
        const corrText = res.correlationDetails
          .map((c) => `r(${c.v1},${c.v2})=${fmt(c.r, 3)}`)
          .join(", ");
        doc
          .fontSize(8)
          .fillColor("#334155")
          .text(safePdfText(`Korrelyatsiya: ${corrText} | Sum = ${fmt(res.covSum, dDec + 2)}`));
      }

      // 4. Decision Rule
      sectionTitle("4. Me'yoriy talablar va qaror qabul qilish (ILAC-G8)");
      const d = res.decision;
      const dBoxY = doc.y;
      const bg = d.compliant ? "#dcfce7" : "#fee2e2";
      const border = d.compliant ? "#15803d" : "#b91c1c";
      const fg = d.compliant ? "#14532d" : "#7f1d1d";
      doc.rect(left, dBoxY, pageWidth, 28).fillAndStroke(bg, border);
      doc
        .fillColor(fg)
        .font("Bold")
        .fontSize(9.5)
        .text(
          safePdfText(
            `Chegara: [${data.normMin || "-"} ; ${data.normMax || "-"}] ${res.resultUnit}  |  dan = ${fmt(d.pFrom, 2)}%, gacha = ${fmt(d.pTo, 2)}%  →  ${d.status}`
          ),
          left + 10,
          dBoxY + 9,
          { width: pageWidth - 20 }
        );
      doc.y = dBoxY + 34;
    } else {
      doc.font("Regular").fontSize(9).fillColor("#475569").text("Hisoblash natijalari mavjud emas.");
    }

    // 5. Signatures
    sectionTitle("5. Hisob-kitobni bajargan xodimlar va imzolar");
    const sorted = sortExecutors(data.executors.map((e) => ({ cat: e.category, name: e.name })));
    if (!sorted.length) {
      doc
        .font("Regular")
        .fontSize(9)
        .fillColor("#0f172a")
        .text("1. Mutaxassis: _________________________    Imzo: _______________");
    } else {
      sorted.forEach((ex, i) => {
        doc
          .font("Regular")
          .fontSize(9)
          .fillColor("#0f172a")
          .text(
            safePdfText(`${i + 1}. ${ex.cat} - ${ex.name}    Imzo: _______________`),
            left,
            doc.y + 4
          );
        doc.moveDown(0.35);
      });
    }

    doc.end();
  });
}
