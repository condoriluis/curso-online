import { z } from "zod";

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Medianoche en Bolivia del día indicado. */
export const dayStart = (d: string) => new Date(`${d}T00:00:00-04:00`);

/** Período pedido, o los últimos doce meses. `to` es el inicio del día siguiente al último. */
export function readRange(from: unknown, to: unknown, now = new Date()) {
  const today = iso(new Date(now.getTime() - 4 * 3600_000)), valid = (v: unknown) => (z.iso.date().safeParse(v).success ? (v as string) : null);
  let b = valid(to) ?? today, a = valid(from);
  if (!a) { const d = new Date(`${b}T00:00:00Z`); a = iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 11, 1))); }
  if (a > b) [a, b] = [b, a];
  // Diez años bastan para cualquier consulta y evitan recorrer siglos de días vacíos.
  if (Date.parse(b) - Date.parse(a) > 3660 * DAY) a = iso(new Date(Date.parse(b) - 3660 * DAY));
  const days = Math.round((Date.parse(b) - Date.parse(a)) / DAY) + 1;
  return { first: a, last: b, from: dayStart(a), to: new Date(dayStart(b).getTime() + DAY), unit: days <= 62 ? ("day" as const) : ("month" as const) };
}
/** Los últimos días hasta hoy, en Bolivia. */
export const lastDays = (n: number, now = new Date()) => readRange(iso(new Date(now.getTime() - 4 * 3600_000 - (n - 1) * DAY)), undefined, now);
export type Range = ReturnType<typeof readRange>;

/** Todos los días o meses del período, también los que no tuvieron ventas. */
export function buckets({ first, last, unit }: Pick<Range, "first" | "last" | "unit">) {
  const out: string[] = [];
  const d = new Date(`${unit === "month" ? `${first.slice(0, 7)}-01` : first}T00:00:00Z`);
  while (iso(d) <= last) {
    out.push(iso(d));
    if (unit === "month") d.setUTCMonth(d.getUTCMonth() + 1); else d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}
export const bucketLabel = (b: string, unit: "day" | "month") => new Intl.DateTimeFormat("es", { timeZone: "UTC", ...(unit === "month" ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" }) }).format(new Date(`${b}T00:00:00Z`));
