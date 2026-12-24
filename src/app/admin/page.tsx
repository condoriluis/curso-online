import Link from "next/link";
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
  const [users, recent, published, reviewing, applications] = await Promise.all([
    db.user.count(), db.user.count({ where: { createdAt: { gte: since() } } }), db.course.count({ where: { status: "PUBLISHED" } }),
    db.courseReview.count({ where: { status: "PENDING" } }), db.instructorApplication.count({ where: { status: "PENDING" } }),
  ]);
  const pending = [{ n: sales.receipts, label: "Comprobantes de pago", href: "/admin/pedidos?ver=revisar" }, { n: sales.refunds, label: "Solicitudes de reembolso", href: "/admin/pedidos?ver=reembolsos" }, { n: applications, label: "Solicitudes de instructor", href: "/admin/instructores" }, { n: reviewing, label: "Cursos y cambios por revisar", href: "/admin/cursos?estado=revisar" }];
  return (
    <>
      <PageTitle title="Resumen" />
      <h2 className="text-2xl">Por atender</h2>
      <ul className="mb-12 mt-4 border-t border-line">{pending.map((p) => (
        <li key={p.href} className="border-b border-line"><Link href={p.href} className="flex items-baseline gap-5 py-4 hover:text-action"><span className={`num w-10 font-display text-3xl font-semibold ${p.n ? "text-progress" : "text-soft"}`}>{p.n}</span><span className="text-lg">{p.label}</span></Link></li>
      ))}</ul>
      <h2 className="text-2xl">La academia hoy</h2>
      <dl className="num mt-4 border-t border-line">{[["Ingresos del mes, menos reembolsos", sum(sales.income, "BOB")], ["Pedidos pagados este mes", sales.orders], ["Suscripciones vigentes", sales.subscribers], ["Cuentas registradas", users], ["Cuentas nuevas en 30 días", recent], ["Cursos publicados", published]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line py-3.5"><dt>{k}</dt><dd className="font-display text-xl font-semibold">{v}</dd></div>)}</dl>
    </>
  );
}
