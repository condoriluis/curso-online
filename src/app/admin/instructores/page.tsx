import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date } from "@/modules/format";
import { ReviewForm } from "@/ui/instructor-forms";
import { Empty, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Solicitudes" };

export default async function Applications() {
  await requireAdmin("/admin/instructores");
  const include = { user: { select: { name: true, email: true } } };
  const [pending, reviewed] = await Promise.all([
    db.instructorApplication.findMany({ where: { status: "PENDING" }, include, orderBy: { createdAt: "asc" }, take: 50 }),
    db.instructorApplication.findMany({ where: { status: { not: "PENDING" } }, include, orderBy: { reviewedAt: "desc" }, take: 20 }),
  ]);
  return (
    <>
      <PageTitle title="Solicitudes de instructor">Al aprobar, la persona recibe acceso al panel y un correo con el aviso.</PageTitle>
      {pending.length ? (
        <ul className="border-t border-line">{pending.map((a) => (
          <li key={a.id} className="grid gap-6 border-b border-line py-7 xl:grid-cols-2">
            <div><h2 className="text-xl">{a.topic}</h2><p className="num mb-3 text-soft">{a.user.name}, {a.user.email}, {date(a.createdAt)}</p><p className="whitespace-pre-line break-words">{a.motivation}</p>{a.sampleUrl && <a className="link mt-3 inline-block break-all" href={a.sampleUrl} target="_blank" rel="noopener noreferrer nofollow">{a.sampleUrl}</a>}</div>
            <ReviewForm id={a.id} />
          </li>
        ))}</ul>
      ) : <Empty title="No hay solicitudes por revisar">Las nuevas aparecerán aquí, de la más antigua a la más reciente.</Empty>}
      {reviewed.length > 0 && <><h2 className="mb-4 mt-14 text-2xl">Resueltas</h2><ul className="border-t border-line">{reviewed.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5"><span>{a.user.name}: {a.topic}</span><Tag strong={a.status === "APPROVED"}>{a.status === "APPROVED" ? "Aprobada" : "Rechazada"}</Tag></li>)}</ul></>}
    </>
  );
}
