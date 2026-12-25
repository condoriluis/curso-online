import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { pendingNow } from "@/modules/admin/queries";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { byPeriod } from "@/modules/reports/queries";
import { bucketLabel, lastDays } from "@/modules/reports/range";
import { salesSummary } from "@/modules/sales/queries";
import { Columns } from "@/ui/columns";
import { sum } from "@/ui/sales/status";
import { PageTitle } from "@/ui/kit";

/** Las altas se cuentan sobre los últimos 30 días. */
const since = () => new Date(Date.now() - 30 * 86_400_000);

export default async function AdminHome() {
  await requireAdmin();
  const [sales, days, pending, users, recent, published] = await Promise.all([
    salesSummary(), byPeriod(lastDays(30)), pendingNow(), db.user.count(), db.user.count({ where: { createdAt: { gte: since() } } }), db.course.count({ where: { status: "PUBLISHED" } }),
  ]);
  const todo = pending.filter((p) => p.n), collected = days.reduce((s, d) => s + d.gross - d.discount, 0);
  return (
    <>
      <PageTitle title="Resumen" />
      <section aria-labelledby="atender" className="mb-10">
        <h2 id="atender" className="mb-4 text-2xl">Por atender</h2>
        {todo.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{todo.map((p) => (
            <li key={p.href}><Link href={p.href} className="group flex h-full items-center gap-4 rounded-md border border-line bg-panel p-4 hover:border-action"><span className="num font-display text-4xl font-extrabold text-progress">{p.n}</span><span className="font-medium leading-snug">{p.label}</span><ArrowRight aria-hidden className="ml-auto size-5 shrink-0 text-soft group-hover:text-action" /></Link></li>
          ))}</ul>
        ) : <p className="flex items-center gap-3 rounded-md bg-tint px-4 py-4"><Check aria-hidden className="size-5 text-action" />Todo al día: no hay pagos, solicitudes ni reportes esperando.</p>}
      </section>
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-labelledby="cobrado">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div><h2 id="cobrado" className="text-2xl">Cobrado en 30 días</h2><p className="num mt-1 font-display text-4xl font-extrabold tracking-tight">{sum(collected, "BOB")}</p></div>
            <Link className="link" href="/admin/reportes">Ver reportes</Link>
          </div>
          {collected ? <Columns title="Por día, después de cupones" data={days.map((d) => ({ label: bucketLabel(d.bucket, "day"), value: d.gross - d.discount }))} format={(v) => sum(v, "BOB")} /> : <p className="border-t border-line pt-4 text-soft">Aquí verás tus ventas de cada día cuando confirmes el primer pago.</p>}
        </section>
        <section aria-labelledby="academia">
          <h2 id="academia" className="text-2xl">La academia</h2>
          <dl className="num mt-3">{[["Ingresos del mes, menos reembolsos", sum(sales.income, "BOB")], ["Pedidos pagados este mes", sales.orders], ["Suscripciones vigentes", sales.subscribers], ["Cuentas registradas", users], ["Cuentas nuevas en 30 días", recent], ["Cursos publicados", published]].map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4 border-b border-line py-3"><dt className="text-soft">{k}</dt><dd className="whitespace-nowrap font-display text-lg font-bold">{v}</dd></div>)}</dl>
        </section>
      </div>
    </>
  );
}
