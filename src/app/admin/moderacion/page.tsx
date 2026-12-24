import Form from "next/form";
import Link from "next/link";
import type { ReportTarget } from "@/generated/prisma/client";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date, plural } from "@/modules/format";
import { findTarget } from "@/modules/moderation/service";
import { Moderate } from "@/ui/moderation";
import { buttonClass, ButtonLink, Empty, inputClass, Pager, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Moderación" };
const SIZE = 25;
const views = { reportes: "Reportes", resenas: "Reseñas", preguntas: "Preguntas", respuestas: "Respuestas" } as const;
const kinds = { RATING: "Reseña", THREAD: "Pregunta", REPLY: "Respuesta" };
type Row = { id: string; type: ReportTarget; body: string; title: string; href: string; author: string; userId: string; at: Date; hidden: boolean };

export default async function Moderation({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/moderacion");
  const raw = await searchParams, q = typeof raw.q === "string" ? raw.q.trim().slice(0, 80) : "";
  const view = typeof raw.ver === "string" && Object.hasOwn(views, raw.ver) ? (raw.ver as keyof typeof views) : "reportes";
  const text = { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const }, user = { select: { name: true } };
  const count = { reportes: () => db.report.groupBy({ by: ["targetType", "targetId"], where: { status: "OPEN" } }).then((r) => r.length), resenas: () => db.rating.count({ where: { comment: text } }), preguntas: () => db.thread.count({ where: { OR: [{ title: text }, { body: text }] } }), respuestas: () => db.reply.count({ where: { body: text } }) };
  const total = await count[view](), pages = Math.max(1, Math.ceil(total / SIZE)), page = Math.min(pages, Math.max(1, Math.trunc(Number(raw.pagina)) || 1));
  const cut = { skip: (page - 1) * SIZE, take: SIZE }, course = { select: { slug: true, title: true } } as const, lesson = { select: { id: true, module: { select: { course } } } } as const;
  const link = (l: { id: string; module: { course: { slug: string } } }, thread: string) => `/aprender/${l.module.course.slug}/${l.id}#pregunta-${thread}`;
  const rows: Row[] = view === "resenas" ? (await db.rating.findMany({ where: { comment: text }, orderBy: { createdAt: "desc" }, ...cut, include: { user, course } })).map((r) => ({ id: r.id, type: "RATING", body: r.comment, title: `${r.course.title}, ${r.stars} de 5`, href: `/cursos/${r.course.slug}`, author: r.user.name, userId: r.userId, at: r.createdAt, hidden: r.status === "HIDDEN" }))
    : view === "preguntas" ? (await db.thread.findMany({ where: { OR: [{ title: text }, { body: text }] }, orderBy: { createdAt: "desc" }, ...cut, include: { user, lesson } })).map((t) => ({ id: t.id, type: "THREAD", body: t.body, title: t.title, href: link(t.lesson, t.id), author: t.user.name, userId: t.userId, at: t.createdAt, hidden: t.status === "HIDDEN" }))
    : view === "respuestas" ? (await db.reply.findMany({ where: { body: text }, orderBy: { createdAt: "desc" }, ...cut, include: { user, thread: { include: { lesson } } } })).map((r) => ({ id: r.id, type: "REPLY", body: r.body, title: r.thread.title, href: link(r.thread.lesson, r.threadId), author: r.user.name, userId: r.userId, at: r.createdAt, hidden: r.status === "HIDDEN" })) : [];
  const groups = view === "reportes" ? await db.report.groupBy({ by: ["targetType", "targetId"], where: { status: "OPEN" }, _min: { createdAt: true }, orderBy: { _min: { createdAt: "asc" } }, ...cut }) : [];
  const reported = await Promise.all(groups.map(async (g) => ({ ...g, target: await findTarget(db, g.targetType, g.targetId), reports: await db.report.findMany({ where: { targetType: g.targetType, targetId: g.targetId, status: "OPEN" }, orderBy: { createdAt: "asc" }, include: { reporter: user } }) })));
  return (
    <>
      <PageTitle title="Moderación">Lo que ocultas deja de verse, pero no se borra. Puedes mostrarlo de nuevo.</PageTitle>
      <nav aria-label="Tipo de contenido" className="mb-7 flex flex-wrap gap-2">{Object.entries(views).map(([k, label]) => <ButtonLink key={k} small kind={k === view ? "primary" : "secondary"} aria-current={k === view ? "page" : undefined} href={`/admin/moderacion?ver=${k}`}>{label}</ButtonLink>)}</nav>
      {view !== "reportes" && <Form action="/admin/moderacion" role="search" className="mb-6 flex max-w-xl gap-2"><input type="hidden" name="ver" value={view} /><label htmlFor="q" className="sr-only">Buscar en el texto</label><input key={q} id="q" name="q" type="search" defaultValue={q} placeholder="Buscar en el texto" className={inputClass} /><button className={buttonClass("secondary")}>Buscar</button></Form>}
      {view === "reportes" && reported.length > 0 && <ul className="border-t border-line">{reported.map(({ targetType, targetId, target, reports }) => (
        <li key={targetId} className="flex flex-wrap items-start justify-between gap-5 border-b border-line py-6"><div className="min-w-0 max-w-prose flex-1 basis-80"><p className="text-sm text-soft">{kinds[targetType]} {target && <>en <Link className="link" href={target.href}>{target.name}</Link></>}</p>
          {target ? <blockquote className="mt-2 whitespace-pre-line break-words border-l-2 border-line pl-4">{target.body.slice(0, 600)}</blockquote> : <p className="mt-2">Su autor ya lo eliminó.</p>}
          <h2 className="mt-4 font-sans text-base font-semibold tracking-normal">{plural(reports.length, "reporte", "reportes")}</h2><ul className="mt-1 space-y-1 text-soft">{reports.map((r) => <li key={r.id} className="break-words">{r.reason} <span className="num text-sm">({r.reporter.name}, {date(r.createdAt)})</span></li>)}</ul></div>
          <Moderate type={targetType} target={targetId} hidden={!target || target.status === "HIDDEN"} reported /></li>
      ))}</ul>}
      {rows.length > 0 && <ul className="border-t border-line">{rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 border-b border-line py-5"><div className="min-w-0 max-w-prose flex-1 basis-80"><h2 className="flex flex-wrap items-center gap-2 text-lg"><Link className="hover:text-action" href={r.href}>{r.title}</Link>{r.hidden && <Tag>Oculta</Tag>}</h2><p className="mt-1 whitespace-pre-line break-words">{r.body.slice(0, 400)}</p><p className="num mt-1 text-sm text-soft"><Link className="link" href={`/admin/usuarios/${r.userId}`}>{r.author}</Link>, {date(r.at)}</p></div><Moderate type={r.type} target={r.id} hidden={r.hidden} /></li>
      ))}</ul>}
      {!total && <Empty title={view === "reportes" ? "No hay reportes por revisar" : "No hay resultados"}>{view === "reportes" ? "Cuando alguien reporte una reseña, pregunta o respuesta recibirás un aviso." : "Prueba con otra palabra o elige otro tipo de contenido."}</Empty>}
      <Pager page={page} pages={pages} url={(p) => `/admin/moderacion?${new URLSearchParams({ ver: view, ...(q && { q }), pagina: String(p) })}`} />
    </>
  );
}
