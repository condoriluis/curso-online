import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/modules/auth/session";
import { editorCourse } from "@/modules/authoring/page";
import { requirements } from "@/modules/authoring/rules";
import { shape } from "@/modules/authoring/service";
import { duration, money, plural } from "@/modules/format";
import { courseStatus } from "@/ui/course-status";
import { Archive } from "@/ui/editor/course-buttons";
import { DecisionForm } from "@/ui/editor/forms";
import { lessonTypes } from "@/ui/editor/lesson-types";
import { ButtonLink, PageTitle, Tag } from "@/ui/kit";
import { Checklist, PendingChanges, ReviewHistory } from "@/ui/reviews";

export const metadata: Metadata = { title: "Revisar curso" };

export default async function AdminCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/cursos/${id}`);
  const { course: c, live } = await editorCourse(id);
  const open = c.reviews.find((r) => r.status === "PENDING");
  return (
    <div className="space-y-12">
      <div><Link className="link text-soft" href="/admin/cursos">Cursos</Link><div className="mt-2"><PageTitle title={c.title}>{c.instructors.map((i) => i.user.name).join(" y ")}. {money(c.price, c.currency)}, {duration(c.durationSec)}.</PageTitle></div>
        <div className="flex flex-wrap items-center gap-3"><Tag strong={c.status === "PUBLISHED"}>{courseStatus[c.status]}</Tag><ButtonLink small kind="secondary" href={`/cursos/${c.slug}`}>Ver ficha</ButtonLink><ButtonLink small kind="secondary" href={`/instructor/cursos/${id}`}>Abrir editor</ButtonLink>{live && <Archive id={id} archived={c.status === "ARCHIVED"} />}</div></div>
      {open?.isChange && <section><h2 className="mb-4 text-2xl">Cambios propuestos</h2><PendingChanges course={c} /></section>}
      {!open?.isChange && <section><h2 className="mb-4 text-2xl">Requisitos</h2><Checklist items={requirements(shape(c))} base={`/instructor/cursos/${id}`} /></section>}
      <section><h2 className="mb-4 text-2xl">Clases</h2>
        <ol className="space-y-6">{c.modules.map((m) => <li key={m.id}><h3 className="border-t-2 border-ink pt-2 text-lg">{m.title} <span className="num font-sans text-sm font-normal text-soft">{plural(m.lessons.length, "clase", "clases")}</span></h3><ul>{m.lessons.map((l) => <li key={l.id} className="flex flex-wrap justify-between gap-3 border-b border-line py-2.5"><span><Link className="link" href={`/cursos/${c.slug}/muestra/${l.id}`}>{l.title}</Link> {!l.isVisible && <Tag>Oculta</Tag>}</span><span className="num text-sm text-soft">{lessonTypes[l.type]}, {duration(l.durationSec)}</span></li>)}</ul></li>)}</ol></section>
      {open && <section><h2 className="mb-5 text-2xl">Tu decisión</h2>{open.note && <p className="mb-5 whitespace-pre-line rounded-md bg-tint p-4"><strong>Nota del instructor:</strong> {open.note}</p>}<DecisionForm key={open.id} review={open.id} isChange={open.isChange} /></section>}
      {c.reviews.length > 0 && <section><h2 className="mb-4 text-2xl">Historial</h2><ReviewHistory reviews={c.reviews} /></section>}
    </div>
  );
}
