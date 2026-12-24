import Link from "next/link";
import { requireInstructor } from "@/modules/auth/session";
import { questionInbox, teachingCourses } from "@/modules/learning/queries";
import { ButtonLink, buttonClass, Empty, inputClass, Pager, PageTitle } from "@/ui/kit";
import { Thread } from "@/ui/learn/questions";
import { threadView } from "@/ui/learn/thread-view";

export const metadata = { title: "Preguntas" };

export default async function Questions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireInstructor();
  const raw = await searchParams;
  const all = raw.ver === "todas";
  const courses = await teachingCourses(user.id);
  const courseId = courses.find((c) => c.id === raw.curso)?.id;
  const { threads, page, pages } = await questionInbox(user.id, { all, courseId, page: Math.max(1, Math.trunc(Number(raw.pagina)) || 1) });
  const url = (o: { ver?: string; pagina?: number }) => `/instructor/preguntas?${new URLSearchParams({ ver: o.ver ?? (all ? "todas" : "pendientes"), ...(courseId && { curso: courseId }), ...(o.pagina && { pagina: String(o.pagina) }) })}`;
  return (
    <>
      <PageTitle title="Preguntas" />
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <nav aria-label="Filtro" className="flex gap-2"><ButtonLink small kind={all ? "secondary" : "primary"} aria-current={all ? undefined : "page"} href={url({ ver: "pendientes" })}>Sin responder</ButtonLink><ButtonLink small kind={all ? "primary" : "secondary"} aria-current={all ? "page" : undefined} href={url({ ver: "todas" })}>Todas</ButtonLink></nav>
        {courses.length > 1 && <form className="flex gap-2"><input type="hidden" name="ver" value={all ? "todas" : "pendientes"} /><select key={courseId} name="curso" aria-label="Curso" defaultValue={courseId ?? ""} className={`${inputClass} min-h-9 text-sm`}><option value="">Todos los cursos</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><button className={buttonClass("secondary", true)}>Filtrar</button></form>}
      </div>
      {threads.length ? threads.map((t) => {
        const c = t.lesson.module.course;
        return <div key={t.id}><p className="border-t-2 border-ink pt-3 text-sm text-soft">{c.title}, <Link className="link" href={`/aprender/${c.slug}/${t.lesson.id}`}>{t.lesson.title}</Link></p><Thread thread={threadView(t, user.id)} teaches heading="h2" /></div>;
      }) : <Empty title={all ? "Todavía no hay preguntas" : "Todo respondido"}>{all ? "Cuando alguien pregunte en una clase, aparecerá aquí y recibirás un aviso." : "No hay preguntas esperando respuesta."}</Empty>}
      <Pager page={page} pages={pages} url={(p) => url({ pagina: p })} />
    </>
  );
}
