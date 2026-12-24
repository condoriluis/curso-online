import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { editorCourse } from "@/modules/authoring/page";
import { courseStatus } from "@/ui/course-status";
import { Withdraw } from "@/ui/editor/course-buttons";
import { ButtonLink, Notice, Tag } from "@/ui/kit";
import { SideNav } from "@/ui/header-client";

type Props = { params: Promise<{ id: string }>; children: ReactNode };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course } = await editorCourse((await params).id);
  return { title: { default: course.title, template: `%s | ${course.title}` }, robots: { index: false } };
}

export default async function Layout({ params, children }: Props) {
  const { id } = await params;
  const { course, locked, manage } = await editorCourse(id);
  const base = `/instructor/cursos/${id}`;
  const last = course.reviews.find((r) => r.status !== "WITHDRAWN");
  const links = [["", "Datos"], ["/temario", "Temario"], ...(manage ? [["/precio", "Precio"]] : []), ["/instructores", "Instructores"], ["/revision", "Revisión"]].map(([p, label]) => ({ href: base + p, label: label! }));
  return (
    <div className="wrap py-8 lg:py-10">
      <div className="mb-7 border-b border-line pb-6">
        <Link className="link text-soft" href="/instructor">Mis cursos</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <h1 className="min-w-0 text-3xl sm:text-4xl">{course.title} <span className="align-middle font-sans tracking-normal"><Tag strong={course.status === "PUBLISHED"}>{courseStatus[course.status]}</Tag></span></h1>
          <ButtonLink kind="secondary" small href={`/cursos/${course.slug}`}>{course.status === "PUBLISHED" ? "Ver en el sitio" : "Vista previa"}</ButtonLink>
        </div>
        {locked && <div className="mt-5 flex flex-wrap items-center gap-4"><Notice ok>Está en revisión y no se puede editar.</Notice><Withdraw id={id} /></div>}
        {course.status === "RETURNED" && last?.comments && <div className="mt-5"><Notice ok={false}><strong>Correcciones pedidas:</strong> <span className="whitespace-pre-line">{last.comments}</span></Notice></div>}
      </div>
      <div className="grid gap-8 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-12"><SideNav label="Secciones del curso" links={links} /><div className="min-w-0 max-w-3xl">{children}</div></div>
    </div>
  );
}
