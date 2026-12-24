import { requireInstructor } from "@/modules/auth/session";
import { date, plural } from "@/modules/format";
import { courseStudents, teachingCourses } from "@/modules/learning/queries";
import { ButtonLink, Empty, Pager, PageTitle, Tag } from "@/ui/kit";
import { GrantAttempt } from "@/ui/learn/buttons";
import { Progress } from "@/ui/learn/progress";

export const metadata = { title: "Alumnos" };

export default async function Students({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireInstructor();
  const raw = await searchParams;
  const courses = await teachingCourses(user.id);
  const course = courses.find((c) => c.id === raw.curso) ?? [...courses].sort((a, b) => b._count.enrollments - a._count.enrollments)[0];
  const data = course && (await courseStudents(user.id, course.id, Math.max(1, Math.trunc(Number(raw.pagina)) || 1)));
  return (
    <>
      <PageTitle title="Alumnos">Avance de quienes estudian tus cursos.</PageTitle>
      {!course ? <Empty title="Todavía no tienes cursos publicados">Cuando publiques uno, verás aquí a sus alumnos.</Empty> : (
        <>
          <nav aria-label="Curso" className="mb-7 flex flex-wrap gap-2">{courses.map((c) => <ButtonLink key={c.id} small kind={c.id === course.id ? "primary" : "secondary"} aria-current={c.id === course.id ? "page" : undefined} href={`/instructor/alumnos?curso=${c.id}`}>{c.title} ({c._count.enrollments})</ButtonLink>)}</nav>
          {data?.students.length ? <>
            <p className="num mb-3 text-soft">{plural(data.total, "alumno", "alumnos")}</p>
            <ul className="border-t border-line">{data.students.map((s) => (
              <li key={s.id} className="grid gap-3 border-b border-line py-5 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center sm:gap-8">
                <div><h2 className="flex flex-wrap items-center gap-2 text-lg">{s.name}{s.completedAt && <Tag strong>Terminó</Tag>}</h2><p className="num text-sm text-soft">Desde {date(s.since)}, última actividad {date(s.last)}</p></div>
                <Progress value={{ done: s.done, total: data.lessons, pct: data.lessons ? Math.floor((s.done / data.lessons) * 100) : 0 }} label={`Avance de ${s.name}`} />
                {s.blocked.map((b) => <div key={b.id} className="flex flex-wrap items-center gap-3 sm:col-span-2"><p>Sin intentos en {b.title}.</p><GrantAttempt lesson={b.id} user={s.id} title={b.title} /></div>)}
              </li>
            ))}</ul>
            <Pager page={data.page} pages={data.pages} url={(p) => `/instructor/alumnos?curso=${course.id}&pagina=${p}`} />
          </> : <Empty title="Nadie se ha inscrito todavía">Comparte el enlace de la ficha para que te encuentren.</Empty>}
        </>
      )}
    </>
  );
}
