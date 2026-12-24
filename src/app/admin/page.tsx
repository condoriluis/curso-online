import Link from "next/link";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { PageTitle } from "@/ui/kit";

/** Las altas se cuentan sobre los últimos 30 días. */
const since = () => new Date(Date.now() - 30 * 86_400_000);

export default async function AdminHome() {
  await requireAdmin();
  const [users, recent, published, reviewing, applications] = await Promise.all([
    db.user.count(), db.user.count({ where: { createdAt: { gte: since() } } }), db.course.count({ where: { status: "PUBLISHED" } }),
    db.course.count({ where: { status: "IN_REVIEW" } }), db.instructorApplication.count({ where: { status: "PENDING" } }),
  ]);
  const pending = [{ n: applications, label: "Solicitudes de instructor", href: "/admin/instructores" }, { n: reviewing, label: "Cursos en revisión", href: "/admin/cursos?estado=IN_REVIEW" }];
  return (
    <>
      <PageTitle title="Resumen" />
      <h2 className="text-2xl">Por atender</h2>
      <ul className="mb-12 mt-4 border-t border-line">{pending.map((p) => (
        <li key={p.href} className="border-b border-line"><Link href={p.href} className="flex items-baseline gap-5 py-4 hover:text-action"><span className={`num w-10 font-display text-3xl font-semibold ${p.n ? "text-progress" : "text-soft"}`}>{p.n}</span><span className="text-lg">{p.label}</span></Link></li>
      ))}</ul>
      <h2 className="text-2xl">La academia hoy</h2>
      <dl className="num mt-4 border-t border-line">{[["Cuentas registradas", users], ["Cuentas nuevas en 30 días", recent], ["Cursos publicados", published]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line py-3.5"><dt>{k}</dt><dd className="font-display text-xl font-semibold">{v}</dd></div>)}</dl>
    </>
  );
}
