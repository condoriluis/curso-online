import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { date } from "@/modules/format";
import { myCourses } from "@/modules/learning/queries";
import { ClaimCertificate } from "@/ui/learn/buttons";
import { Progress } from "@/ui/learn/progress";
import { tone } from "@/ui/course";
import { ButtonLink, Empty, PageTitle, Tag } from "@/ui/kit";
import { Weave } from "@/ui/weave";

export const metadata: Metadata = { title: "Mi aprendizaje", robots: { index: false } };

export default async function Learning() {
  const user = await requireUser("/aprender");
  const { courses, certificates } = await myCourses(user.id);
  const lapsed = courses.filter((c) => c.lapsed), open = courses.filter((c) => !c.lapsed);
  const active = open.filter((c) => !c.completedAt), finished = open.filter((c) => c.completedAt);
  const [first, ...rest] = active;
  const row = (c: (typeof courses)[number]) => (
    <li key={c.id} className="grid gap-4 border-b border-line py-6 md:grid-cols-[minmax(0,1fr)_15rem_auto] md:items-center md:gap-8">
      <div className="min-w-0"><h3 className="text-xl"><Link className="hover:text-action" href={`/aprender/${c.course.slug}`}>{c.course.title}</Link></h3><p className="text-soft">{c.course.instructors.map((i) => i.user.name).join(" y ")}</p></div>
      <Progress value={c.progress} label={`Avance en ${c.course.title}`} />
      {c.lapsed ? <ButtonLink small kind="secondary" href={`/cursos/${c.course.slug}`}>Recuperar acceso</ButtonLink> : c.progress.complete && !c.completedAt ? <ClaimCertificate course={c.courseId} /> : <ButtonLink small kind="secondary" href={`/aprender/${c.course.slug}`}>{c.completedAt ? "Repasar" : "Continuar"}</ButtonLink>}
    </li>
  );
  return (
    <div className="wrap py-10 lg:py-14">
      <PageTitle title="Mi aprendizaje" />
      {!courses.length && <Empty title="Todavía no estás en ningún curso" action={<ButtonLink href="/cursos?precio=gratis">Ver cursos gratuitos</ButtonLink>}>Elige uno y empieza hoy. Tu avance se guarda solo y puedes seguir desde cualquier dispositivo.</Empty>}
      {first && (
        <section aria-label="Continuar" className="cover relative overflow-hidden rounded-md p-6 sm:p-9" data-tone={tone(first.course.category)}>
          <Weave seed={first.course.slug} tone={tone(first.course.category)} cols={20} rows={20} className="absolute inset-y-0 right-0 hidden h-full w-[28%] lg:block" />
          <p>Continúa donde quedaste</p>
          <h2 className="mt-2 text-3xl sm:text-4xl lg:max-w-[68%]">{first.course.title}</h2>
          {first.next && <p className="mt-3 text-lg text-white/90">{first.next.title}</p>}
          <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4">
            {first.progress.complete ? <ClaimCertificate course={first.courseId} /> : <Link href={`/aprender/${first.course.slug}${first.next ? `/${first.next.id}` : ""}`} className="inline-flex min-h-12 items-center rounded-md bg-white px-5 font-semibold text-[#10131c] hover:bg-white/90">{first.progress.done || first.lastLessonId ? "Continuar" : "Empezar"}</Link>}
            <div className="min-w-52 flex-1 sm:max-w-xs"><div role="progressbar" aria-label={`Avance en ${first.course.title}`} aria-valuenow={first.progress.pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 rounded-sm bg-white/25"><div className="h-full rounded-sm bg-[#efb457]" style={{ width: `${first.progress.pct}%` }} /></div><p className="num mt-1.5 text-sm">{first.progress.done} de {first.progress.total} clases, {first.progress.pct} %</p></div>
          </div>
        </section>
      )}
      {rest.length > 0 && <section className="mt-12"><h2 className="text-2xl">En curso</h2><ul className="mt-3 border-t border-line">{rest.map(row)}</ul></section>}
      {finished.length > 0 && <section className="mt-12"><h2 className="text-2xl">Terminados</h2><ul className="mt-3 border-t border-line">{finished.map(row)}</ul></section>}
      {lapsed.length > 0 && <section className="mt-12"><h2 className="text-2xl">En pausa</h2><p className="mt-1 text-soft">Estaban en tu suscripción. Tu avance sigue guardado.</p><ul className="mt-3 border-t border-line">{lapsed.map(row)}</ul></section>}
      {certificates.length > 0 && <section className="mt-12"><h2 className="text-2xl">Certificados</h2>
        <ul className="mt-3 border-t border-line">{certificates.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4"><div><Link className="link font-semibold" href={`/certificados/${c.code}`}>{c.courseTitle}</Link> {c.revokedAt && <Tag>Revocado</Tag>}<p className="num text-sm text-soft">{date(c.issuedAt)}, {c.code}</p></div>{!c.revokedAt && <a className="link" href={`/certificados/${c.code}/pdf`}>Descargar PDF</a>}</li>)}</ul></section>}
    </div>
  );
}
