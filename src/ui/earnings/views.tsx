import type { balanceOf } from "@/modules/earnings/service";
import { entryText, entryType, type Entry } from "@/modules/earnings/queries";
import { date, dateTime } from "@/modules/format";
import { sum } from "../sales/status";

/** Los descuentos llevan signo menos, no paréntesis ni color solo. */
export const signed = (cents: number) => (cents < 0 ? `−${sum(-cents, "BOB")}` : sum(cents, "BOB"));

export function Balance({ b }: { b: Awaited<ReturnType<typeof balanceOf>> }) {
  return (
    <dl className="num grid border-y border-line max-sm:divide-y max-sm:divide-line sm:grid-cols-[1.4fr_1fr_1fr_1fr]">{[["Disponible", b.available], ["Pendiente", b.pending], ["En retiro", b.requested], ["Ya pagado", b.paid]].map(([k, v], i) => (
      <div key={k} className={`flex justify-between gap-4 py-4 sm:block sm:py-5 ${i ? "sm:border-l sm:border-line sm:pl-5" : ""}`}><dt className="text-soft">{k}</dt><dd className={`font-display font-bold ${i ? "text-xl sm:text-2xl" : "text-3xl text-action sm:text-4xl"}`}>{signed(v as number)}</dd></div>
    ))}</dl>
  );
}
export function Movements({ rows, now }: { rows: Entry[]; now: Date }) {
  return (
    <ul className="border-t border-line">{rows.map((e) => (
      <li key={e.id} className="num flex items-start justify-between gap-5 border-b border-line py-3.5"><div className="min-w-0"><p><strong>{entryType(e)}</strong> <span className="break-words">{entryText(e)}</span></p><p className="text-sm text-soft">{dateTime(e.createdAt)}{e.split && `, estudio del ${date(e.split.start)} al ${date(e.split.end)}`}{e.availableAt > now && `, disponible el ${date(e.availableAt)}`}</p></div><p className={`shrink-0 font-semibold ${e.amount < 0 ? "text-danger" : ""}`}>{signed(e.amount)}</p></li>
    ))}</ul>
  );
}
export const payoutNames = { REQUESTED: "En proceso", PAID: "Pagado", REJECTED: "Rechazado", CANCELLED: "Cancelado" };
