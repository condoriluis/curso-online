import Form from "next/form";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/modules/auth/session";
import { byInstructor, byPeriod, byProduct, net } from "@/modules/reports/queries";
import { bucketLabel, readRange } from "@/modules/reports/range";
import { Columns } from "@/ui/columns";
import { signed } from "@/ui/earnings/views";
import { buttonClass, Empty, Field, PageTitle } from "@/ui/kit";
import { sum } from "@/ui/sales/status";

export const metadata = { title: "Reportes" };

function Table({ id, title, csv, head, rows, foot }: { id: string; title: string; csv: string; head: string[]; rows: { key: string; cells: ReactNode[] }[]; foot?: ReactNode[] }) {
  const cell = "whitespace-nowrap py-3 pl-5 text-right";
  return (
    <section aria-labelledby={id}><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 id={id} className="text-2xl">{title}</h2><a className={buttonClass("secondary", true)} href={csv} download>Descargar CSV</a></div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby={id}><table className="num w-full min-w-[40rem] text-left"><thead className="border-b-2 border-ink text-soft"><tr>{head.map((h, i) => <th key={h} scope="col" className={`py-2 font-medium ${i ? "pl-5 text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key} className="border-b border-line">{r.cells.map((c, i) => i ? <td key={i} className={cell}>{c}</td> : <th key={i} scope="row" className="py-3 font-medium">{c}</th>)}</tr>)}</tbody>
        {foot && <tfoot><tr className="font-semibold">{foot.map((c, i) => i ? <td key={i} className={cell}>{c}</td> : <th key={i} scope="row" className="py-3">{c}</th>)}</tr></tfoot>}</table></div>
    </section>
  );
}

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/reportes");
  const q = await searchParams, range = readRange(q.desde, q.hasta);
  const [periods, products, instructors] = await Promise.all([byPeriod(range), byProduct(range), byInstructor(range)]);
  const add = <T extends object>(rows: T[], k: { [P in keyof T]: T[P] extends number ? P : never }[keyof T]) => rows.reduce((s, r) => s + (r[k] as number), 0);
  const all = { orders: add(periods, "orders"), gross: add(periods, "gross"), discount: add(periods, "discount"), refunds: add(periods, "refunds") };
  const earned = add(instructors, "total"), minus = (v: number) => (v ? signed(-v) : "Bs 0");
  const csv = (vista: string) => `/api/reportes?${new URLSearchParams({ vista, desde: range.first, hasta: range.last })}`;
  const shown = periods.filter((p) => range.unit === "month" || p.orders || p.refunds);
  return (
    <div className="space-y-14">
      <section><PageTitle title="Reportes">Las ventas cuentan el día en que se confirmó el pago; los reembolsos, el día en que se hicieron.</PageTitle>
        <Form action="/admin/reportes" className="flex flex-wrap items-end gap-4"><Field label="Desde" name="desde" type="date" defaultValue={range.first} key={range.first} /><Field label="Hasta" name="hasta" type="date" defaultValue={range.last} key={`h${range.last}`} /><button className={buttonClass("secondary")}>Ver período</button><Link className="link pb-3" href="/admin/reportes">Últimos 12 meses</Link></Form>
        <dl className="num mt-9 border-t-2 border-ink">{[["Ventas", sum(all.gross, "BOB")], ["Descuentos con cupón", minus(all.discount)], ["Reembolsos", minus(all.refunds)], ["Cobrado neto", signed(net(all))], ["Ganancias de instructores", minus(earned)], ["Queda en la plataforma", signed(net(all) - earned)]].map(([k, v], i) => <div key={k} className={`flex justify-between gap-4 border-b border-line py-3 ${i === 3 || i === 5 ? "font-semibold" : ""}`}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="mt-3 max-w-prose text-sm text-soft">Incluye lo cobrado por suscripciones que todavía no se reparte: se asigna a los instructores al terminar cada mes.</p></section>
      {all.orders || all.refunds ? <>
        <Columns title={`Cobrado por ${range.unit === "month" ? "mes" : "día"}, después de cupones`} data={periods.map((p) => ({ label: bucketLabel(p.bucket, range.unit), value: p.gross - p.discount }))} format={(v) => sum(v, "BOB")} />
        <Table id="periodo" title={range.unit === "month" ? "Por mes" : "Por día"} csv={csv("periodo")} head={[range.unit === "month" ? "Mes" : "Día", "Pedidos", "Ventas", "Descuentos", "Reembolsos", "Neto"]} rows={shown.map((p) => ({ key: p.bucket, cells: [bucketLabel(p.bucket, range.unit), p.orders, sum(p.gross, "BOB"), minus(p.discount), minus(p.refunds), signed(net(p))] }))} foot={["Total", all.orders, sum(all.gross, "BOB"), minus(all.discount), minus(all.refunds), signed(net(all))]} />
        <Table id="productos" title="Por curso y plan" csv={csv("productos")} head={["Producto", "Vendidos", "Ventas", "Descuentos", "Reembolsos", "Neto"]} rows={products.map((p, i) => ({ key: `${i}${p.title}`, cells: [p.title, p.sold, sum(p.gross, "BOB"), minus(p.discount), minus(p.refunds), signed(net(p))] }))} />
      </> : <Empty title="No hubo ventas en este período">Elige otras fechas para comparar.</Empty>}
      {instructors.length > 0 && <Table id="instructores" title="Por instructor" csv={csv("instructores")} head={["Instructor", "Ventas", "Suscripciones", "Reembolsos", "Ajustes", "Ganancia"]} rows={instructors.map((i) => ({ key: i.id, cells: [<Link key="l" className="link" href={`/admin/retiros/${i.id}`}>{i.name}</Link>, signed(i.sales), signed(i.subscriptions), signed(i.refunds), signed(i.adjustments), signed(i.total)] }))} />}
      {all.orders > 0 && <p><a className="link" href={csv("detalle")} download>Descargar el detalle de cada venta</a>, con datos de factura, para tu contabilidad.</p>}
    </div>
  );
}
