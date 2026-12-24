import type { Metadata } from "next";
import Link from "next/link";
import { requireInstructor } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { money, plural } from "@/modules/format";
import { Stars } from "@/ui/course";
import { courseStatus } from "@/ui/course-status";
import { Empty, PageTitle, Tag } from "@/ui/kit";

export const metadata: Metadata = { title: "Panel de instructor", robots: { index: false } };

export default async function InstructorPanel() {
  const user = await requireInstructor();
  const courses = await db.course.findMany({ where: { instructors: { some: { userId: user.id } } }, orderBy: { updatedAt: "desc" } });
  return (
    <div className="wrap py-12">
      <PageTitle title="Mis cursos">El editor para crear y modificar cursos llega en la próxima etapa. Por ahora puedes revisar los que tienes asignados.</PageTitle>
      {courses.length ? (
        <ul className="border-t border-line">{courses.map((c) => (
          <li key={c.id} className="grid gap-2 border-b border-line py-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div><h2 className="text-xl"><Link className="hover:text-action" href={`/cursos/${c.slug}`}>{c.title}</Link></h2><p className="num mt-1 flex flex-wrap gap-x-5 text-sm text-soft"><span>{plural(c.lessonCount, "clase", "clases")}</span><span>{money(c.price, c.currency)}</span><Stars avg={c.ratingAvg} count={c.ratingCount} /></p></div>
            <Tag strong={c.status === "PUBLISHED"}>{courseStatus[c.status]}</Tag>
          </li>
        ))}</ul>
      ) : <Empty title="Todavía no tienes cursos">Cuando abramos el editor, podrás crear el primero desde aquí.</Empty>}
    </div>
  );
}
