type Cell = string | number | Date | null;
const text = (c: Cell) => {
  if (c === null) return "";
  if (typeof c === "number") return String(c).replace(".", ",");
  if (c instanceof Date) return new Date(c.getTime() - 4 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
  // Un texto que empieza así se ejecutaría como fórmula al abrir el archivo.
  const safe = /^[=+\-@\t\r]/.test(c) ? `'${c}` : c;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
/** Punto y coma y coma decimal: así lo abre una hoja de cálculo en español. */
export const csv = (rows: Cell[][]) => `\uFEFF${rows.map((r) => r.map(text).join(";")).join("\r\n")}\r\n`;
export const csvResponse = (name: string, rows: Cell[][]) =>
  new Response(csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`, "Cache-Control": "private, no-store" } });
