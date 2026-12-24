import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date } from "@/modules/format";
import { GrantCourse, RevokeCertificate, RevokeCourse } from "@/ui/learn/buttons";
import { PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Detalle de la cuenta" };
const sources = { FREE: "Gratuita", MANUAL: "Manual", PURCHASE: "Compra", SUBSCRIPTION: "Suscripción" };

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/usuarios/${id}`);
  const u = await db.user.findUnique({ where: { id }, include: { enrollments: { orderBy: { createdAt: "desc" }, include: { course: { select: { title: true } } } }, certificates: { orderBy: { issuedAt: "desc" } }, courses: { select: { courseId: true } }, instructor: { select: { id: true } } } });
  if (!u) notFound();
  const taken = [...u.enrollments.filter((e) => e.status === "ACTIVE" && e.source !== "SUBSCRIPTION").map((e) => e.courseId), ...u.courses.map((c) => c.courseId)];
  const courses = await db.course.findMany({ where: { status: { in: ["PUBLISHED", "ARCHIVED"] }, id: { notIn: taken } }, orderBy: { title: "asc" }, select: { id: true, title: true } });
  return (
    <div className="space-y-12">
      <div><Link className="link text-soft" href="/admin/usuarios">Usuarios</Link><div className="mt-2"><PageTitle title={u.name}>{u.email}. Desde {date(u.createdAt)}.</PageTitle></div>{u.status === "SUSPENDED" && <Tag>Suspendida</Tag>}</div>
      <section><h2 className="mb-4 text-2xl">Cursos</h2>
        {u.enrollments.length ? <ul className="mb-8 border-t border-line">{u.enrollments.map((e) => <li key={e.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4"><div><p className="font-medium">{e.course.title} {e.status === "REVOKED" && <Tag>Acceso retirado</Tag>}{e.completedAt && <Tag strong>Terminó</Tag>}</p><p className="num text-sm text-soft">{sources[e.source]}, desde {date(e.createdAt)}</p></div>{e.status === "ACTIVE" && <RevokeCourse id={e.id} title={e.course.title} />}</li>)}</ul> : <p className="mb-8 text-soft">No está en ningún curso.</p>}
        {u.status === "ACTIVE" && <GrantCourse user={u.id} courses={courses} />}
      </section>
      {u.instructor && <section><h2 className="text-2xl">Ganancias</h2><p className="mt-2"><Link className="link" href={`/admin/retiros/${u.id}`}>Ver su saldo y su comisión</Link></p></section>}
      <section><h2 className="text-2xl">Pedidos</h2><p className="mt-2"><Link className="link" href={`/admin/pedidos?q=${encodeURIComponent(u.email)}`}>Ver los pedidos de esta cuenta</Link></p></section>
      {u.certificates.length > 0 && <section><h2 className="mb-4 text-2xl">Certificados</h2><ul className="border-t border-line">{u.certificates.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4"><div><Link className="link font-medium" href={`/certificados/${c.code}`}>{c.courseTitle}</Link> {c.revokedAt && <Tag>Revocado</Tag>}<p className="num text-sm text-soft">{date(c.issuedAt)}, {c.code}</p></div><RevokeCertificate id={c.id} revoked={Boolean(c.revokedAt)} /></li>)}</ul></section>}
    </div>
  );
}
