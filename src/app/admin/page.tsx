import Link from "next/link";
import { pendingWork } from "@/modules/admin/pending";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { salesSummary } from "@/modules/sales/queries";
import { sum } from "@/ui/sales/status";
import { PageTitle } from "@/ui/kit";

/** Las altas se cuentan sobre los últimos 30 días. */
const since = () => new Date(Date.now() - 30 * 86_400_000);

export default async function AdminHome() {
  await requireAdmin();
  const sales = await salesSummary();
  const [pending, users, recent, published] = await Promise.all([
    pendingWork(db), db.user.count(), db.user.count({ where: { createdAt: { gte: since() } } }), db.course.count({ where: { status: "PUBLISHED" } }),
  ]);
  return (
    <>
      <PageTitle title="Resumen" />
      <h2 className="text-2xl">Por atender</h2>
      <ul className="mb-12 mt-4 border-t border-line">{pending.map((p) => (
        <li key={p.href} className="border-b border-line"><Link href={p.href} className="flex items-baseline gap-5 py-4 hover:text-action"><span className={`num w-10 font-display text-3xl font-semibold ${p.n ? "text-progress" : "text-soft"}`}>{p.n}</span><span className="text-lg">{p.label}</span></Link></li>
      ))}</ul>
      <div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="text-2xl">La academia hoy</h2><Link className="link" href="/admin/reportes">Ver reportes</Link></div>
      <dl className="num mt-4 border-t border-line">{[["Ingresos del mes, menos reembolsos", sum(sales.income, "BOB")], ["Pedidos pagados este mes", sales.orders], ["Suscripciones vigentes", sales.subscribers], ["Cuentas registradas", users], ["Cuentas nuevas en 30 días", recent], ["Cursos publicados", published]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line py-3.5"><dt>{k}</dt><dd className="font-display text-xl font-semibold">{v}</dd></div>)}</dl>
    </>
  );
}
