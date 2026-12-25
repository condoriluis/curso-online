import { THREADS, weave } from "@/modules/catalog/weave";
import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { encode } from "uqr";
import { date, duration } from "@/modules/format";
import { palette } from "@/modules/site/color";

const font = (family: string, subset: string, weight: number) =>
  path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules/@fontsource", family, "files", `${family}-${subset}-${weight}-normal.woff`);

type Data = { studentName: string; courseTitle: string; instructors: string; durationSec: number; issuedAt: Date; code: string };

/** Certificado A4 apaisado con el mismo lenguaje del sitio: líneas finas y numeración a la izquierda. */
export async function certificatePdf(c: Data, url: string, brand: { name: string; color: string }): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0, info: { Title: `Certificado: ${c.courseTitle}`, Author: brand.name }, lang: "es" });
  const chunks: Buffer[] = [];
  doc.on("data", (d: Buffer) => chunks.push(d));
  const end = new Promise<Buffer>((resolve, reject) => { doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject); });

  doc.registerFont("display", font("archivo", "latin", 700)).registerFont("display-ext", font("archivo", "latin-ext", 700));
  doc.registerFont("text", font("figtree", "latin", 400)).registerFont("text-ext", font("figtree", "latin-ext", 400));
  // Las letras latinas menos comunes (ő, ș, ł) vienen en otro archivo de la fuente.
  const runs = (s: string) => s.normalize("NFC").match(/[\u0100-\u024F\u1E00-\u1EFF]+|[^\u0100-\u024F\u1E00-\u1EFF]+/g) ?? [""];
  const isExt = (s: string) => /^[\u0100-\u024F\u1E00-\u1EFF]/.test(s);
  const measure = (s: string, face: string, size: number) => runs(s).reduce((w, r) => w + doc.font(isExt(r) ? `${face}-ext` : face).fontSize(size).widthOfString(r), 0);
  function line(s: string, face: string, size: number, x: number, y: number, color: string) {
    let at = x;
    for (const r of runs(s)) {
      doc.font(isExt(r) ? `${face}-ext` : face).fontSize(size).fillColor(color).text(r, at, y, { lineBreak: false });
      at += doc.widthOfString(r);
    }
  }
  /** Reparte en líneas y reduce el tamaño hasta que quepa. */
  function block(s: string, face: string, size: number, min: number, x: number, y: number, width: number, max: number, color: string) {
    for (let n = size; ; n -= 1) {
      const lines: string[] = [];
      for (const word of s.split(/\s+/)) {
        const next = lines.length ? `${lines.at(-1)} ${word}` : word;
        if (lines.length && measure(next, face, n) <= width) lines[lines.length - 1] = next;
        else lines.push(word);
      }
      if ((lines.length <= max && lines.every((l) => measure(l, face, n) <= width)) || n <= min) {
        lines.slice(0, max).forEach((l, i) => line(l, face, n, x, y + i * n * 1.12, color));
        return y + Math.min(lines.length, max) * n * 1.12;
      }
    }
  }

  const { width: W, height: H } = doc.page, ink = "#10131c", soft = "#545a69", brandInk = palette(brand.color).light.action;
  doc.rect(0, 0, W, H).fill("#ffffff");
  doc.rect(0, 0, 210, H).fill(brandInk);
  // El mismo tejido que muestra la página del certificado, en el borde de la franja.
  doc.save().translate(194, 0).scale(4);
  weave(c.code, 4, Math.ceil(H / 4)).forEach((d, i) => { if (d) doc.path(d).fill(THREADS[0]![i]!); });
  doc.restore();
  // El logotipo, igual que public/icon.svg.
  doc.save().translate(40, 52).scale(2.6);
  doc.path("M4 3h3v11h9v3H4z").fill("#ffffff").path("M9 3h2v2h2v2h2v2h-2v2h-2v2H9v-2h2V9h2V7h-2V5H9z").fill("#ffb81c");
  doc.restore();
  block(brand.name, "display", 17, 9, 48, 120, 140, 2, "#ffffff");
  const qr = encode(url, { border: 0 }), cell = 114 / qr.size;
  doc.rect(40, H - 212, 130, 130).fill("#ffffff");
  doc.fillColor(ink);
  qr.data.forEach((row, y) => row.forEach((on, x) => { if (on) doc.rect(48 + x * cell, H - 204 + y * cell, cell + 0.2, cell + 0.2); }));
  doc.fill();
  line("Verifica este certificado", "text", 10, 40, H - 70, "#ffffff");
  line(c.code, "display", 12, 40, H - 55, "#ffffff");

  const x = 262, w = W - x - 56;
  line("Certificado de finalización", "text", 15, x, 66, soft);
  let y = block(c.studentName, "display", 44, 20, x, 104, w, 2, ink) + 26;
  line("completó el curso", "text", 15, x, y, soft);
  y = block(c.courseTitle, "display", 28, 14, x, y + 28, w, 3, brandInk);
  const rows: [string, string][] = [["Enseñado por", c.instructors], ["Duración", duration(c.durationSec)], ["Fecha", date(c.issuedAt)]];
  let top = Math.max(y + 34, H - 190);
  for (const [k, v] of rows) {
    doc.moveTo(x, top).lineTo(W - 56, top).lineWidth(0.8).strokeColor("#c3c8d6").stroke();
    line(k, "text", 12, x, top + 11, soft);
    block(v, "text", 12, 8, x + 110, top + 11, w - 110, 1, ink);
    top += 36;
  }
  doc.link(40, H - 212, 130, 130, url);
  doc.end();
  return end;
}
