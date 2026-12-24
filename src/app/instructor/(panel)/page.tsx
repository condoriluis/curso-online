import Link from "next/link";
import { requireInstructor } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { money, plural } from "@/modules/format";
import { Stars } from "@/ui/course";
import { courseStatus } from "@/ui/course-status";
import { Archive, Duplicate, Respond } from "@/ui/editor/course-buttons";
import { newStudents, waitingQuestions } from "@/modules/learning/queries";
import { monthEarnings } from "@/modules/sales/queries";
import { sum } from "@/ui/sales/status";
import { ButtonLink, Empty, PageTitle, Tag } from "@/ui/kit";

export default async function InstructorPanel() {
  const user = await requireInstructor();
  const [earned, waiting, students, courses, invitations] = await Promise.all([
    monthEarnings(user.id), waitingQuestions(user.id), newStudents(user.id),
    db.course.findMany({ where: { instructors: { some: { userId: user.id } } }, orderBy: { updatedAt: "desc" }, include: { instructors: { where: { userId: user.id } }, reviews: { where: { status: "PENDING" }, select: { isChange: true } } } }),
    db.courseInvitation.findMany({ where: { userId: user.id, status: "PENDING" }, include: { course: { select: { title: true, instructors: { where: { isOwner: true }, select: { user: { select: { name: true } } } } } } } }),
  ]);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4"><PageTitle title="Mis cursos" />{courses.length > 0 && <ButtonLink href="/instructor/cursos/nuevo">Crear curso</ButtonLink>}</div>
      {courses.some((c) => c.publishedAt) && <dl className="num mb-10 grid border-y border-line max-sm:divide-y max-sm:divide-line sm:grid-cols-3">{[["Ganancias del mes", sum(earned, "BOB"), null], ["Preguntas sin responder", waiting, "/instructor/preguntas"], ["Alumnos nuevos en 30 días", students, "/instructor/alumnos"]].map(([k, v, href], i) => <div key={k} className={`relative py-5 ${href ? "hover:text-action" : ""} ${i ? "sm:border-l sm:border-line sm:pl-6" : ""}`}><dt>{href ? <Link className="after:absolute after:inset-0" href={String(href)}>{k}</Link> : k}</dt><dd className="font-display text-3xl font-bold">{v}</dd></div>)}</dl>}
      {invitations.length > 0 && (
        <section className="mb-10" aria-labelledby="invitaciones"><h2 id="invitaciones" className="mb-3 text-2xl">Invitaciones</h2>
          <ul className="border-t border-line">{invitations.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4"><p>{i.course.instructors[0]?.user.name} te propone enseñar en <strong>{i.course.title}</strong> con <span className="num">{i.sharePct} %</span> del reparto.</p><Respond id={i.id} /></li>
          ))}</ul>
        </section>
      )}
      {courses.length ? (
        <ul className="border-t border-line">{courses.map((c) => (
          <li key={c.id} className="grid gap-4 border-b border-line py-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
            <div className="min-w-0"><h2 className="flex flex-wrap items-center gap-2 text-xl"><Link className="hover:text-action" href={`/instructor/cursos/${c.id}`}>{c.title}</Link><Tag strong={c.status === "PUBLISHED"}>{courseStatus[c.status]}</Tag>{c.reviews.some((r) => r.isChange) && <Tag>Cambios en revisión</Tag>}</h2>
              <p className="num mt-1 flex flex-wrap gap-x-5 text-sm text-soft"><span>{plural(c.lessonCount, "clase", "clases")}</span><span>{money(c.price, c.currency)}</span>{c.status === "PUBLISHED" && <Stars avg={c.ratingAvg} count={c.ratingCount} />}</p></div>
            <div className="flex flex-wrap gap-2"><ButtonLink small kind="secondary" href={`/instructor/cursos/${c.id}`}>Editar</ButtonLink><Duplicate id={c.id} />{c.instructors[0]?.isOwner && (c.status === "PUBLISHED" || c.status === "ARCHIVED") && <Archive id={c.id} archived={c.status === "ARCHIVED"} />}</div>
          </li>
        ))}</ul>
      ) : <Empty title="Crea tu primer curso" action={<ButtonLink href="/instructor/cursos/nuevo">Crear curso</ButtonLink>}>Empieza con un título y una categoría. Nadie lo verá hasta que lo envíes a revisión y se apruebe.</Empty>}
    </>
  );
}
