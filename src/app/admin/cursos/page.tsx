import Link from "next/link";
import { CourseStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/modules/auth/session";
import { toggleFeatured } from "@/modules/catalog/actions";
import { db } from "@/modules/db";
import { money } from "@/modules/format";
import { ActionButton } from "@/ui/action-form";
import { courseStatus } from "@/ui/course-status";
import { ButtonLink, Empty, Pager, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Cursos" };
const SIZE = 20;

export default async function Courses({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/cursos");
  const raw = await searchParams;
  const status = Object.values(CourseStatus).find((s) => s === raw.estado);
  const where = status ? { status } : {};
  const pages = Math.max(1, Math.ceil((await db.course.count({ where })) / SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(raw.pagina)) || 1));
  const courses = await db.course.findMany({ where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (page - 1) * SIZE, take: SIZE, include: { category: true, instructors: { orderBy: { isOwner: "desc" }, include: { user: { select: { name: true } } } } } });
  const url = (s?: string, p = 1) => `/admin/cursos?${new URLSearchParams({ ...(s && { estado: s }), ...(p > 1 && { pagina: String(p) }) })}`.replace(/\?$/, "");
  return (
    <>
      <PageTitle title="Cursos">Los destacados aparecen en el inicio; el más reciente ocupa la portada.</PageTitle>
      <nav aria-label="Estado" className="mb-6 flex flex-wrap gap-2">{[undefined, ...Object.values(CourseStatus)].map((s) => <ButtonLink key={s ?? "todos"} small kind={s === status ? "primary" : "secondary"} aria-current={s === status ? "page" : undefined} href={url(s)}>{s ? courseStatus[s] : "Todos"}</ButtonLink>)}</nav>
      {courses.length ? <ul className="border-t border-line">{courses.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-5">
          <div className="min-w-0"><h2 className="flex flex-wrap items-center gap-2 text-lg"><Link className="hover:text-action" href={`/cursos/${c.slug}`}>{c.title}</Link><Tag strong={c.status === "PUBLISHED"}>{courseStatus[c.status]}</Tag>{c.featured && <Tag>Destacado</Tag>}</h2><p className="num text-soft">{c.category.name}, {money(c.price, c.currency)}, {c.instructors.map((i) => i.user.name).join(" y ")}</p></div>
          {c.status === "PUBLISHED" && <ActionButton action={toggleFeatured} fields={{ id: c.id, featured: String(!c.featured) }} label={c.featured ? "Quitar de destacados" : "Destacar"} />}
        </li>
      ))}</ul> : <Empty title="No hay cursos en este estado">Elige otro estado para ver más cursos.</Empty>}
      <Pager page={page} pages={pages} url={(p) => url(status, p)} />
    </>
  );
}
