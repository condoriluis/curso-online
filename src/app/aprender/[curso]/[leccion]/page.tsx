import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Download } from "lucide-react";
import { requireUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { fileSize } from "@/modules/format";
import { studyCourse, studyLesson, studyQuiz } from "@/modules/learning/queries";
import { ClaimCertificate, RatingForm } from "@/ui/learn/buttons";
import { Notes } from "@/ui/learn/notes";
import { DoneButton, VideoPlayer, Visit } from "@/ui/learn/player";
import { Progress, Syllabus } from "@/ui/learn/progress";
import { AskForm, Thread } from "@/ui/learn/questions";
import { Quiz } from "@/ui/learn/quiz";
import { Tabs } from "@/ui/learn/tabs";
import { threadView } from "@/ui/learn/thread-view";
import { ButtonLink } from "@/ui/kit";
import { RichText } from "@/ui/rich-text";
import { SyllabusNav } from "@/ui/learn/syllabus-nav";

type Props = { params: Promise<{ curso: string; leccion: string }> };

async function load({ params }: Props) {
  const { curso, leccion } = await params;
  const user = await requireUser(`/aprender/${curso}/${leccion}`);
  const study = await studyCourse(curso, user);
  // Sin acceso se muestra la ficha, donde puede inscribirse.
  if (!study) redirect(`/cursos/${curso}`);
  const index = study.lessons.findIndex((l) => l.id === leccion);
  if (index < 0) notFound();
  return { user, study, index };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { study, index } = await load(props);
  return { title: `${study.lessons[index]!.title} | ${study.course.title}`, robots: { index: false } };
}

export default async function LessonPage(props: Props) {
  const { user, study: s, index } = await load(props);
  const { course } = s, student = s.access === "student", summary = s.lessons[index]!;
  const link = (l?: { id: string; title: string }) => (l ? { href: `/aprender/${course.slug}/${l.id}`, title: l.title } : null);
  const next = link(s.lessons[index + 1]), previous = link(s.lessons[index - 1]);
  const [{ lesson: l, progress, notes, threads }, quiz, rating] = await Promise.all([
    studyLesson(summary.id, user, s.teaches),
    summary.type === "QUIZ" ? studyQuiz(summary.id, user.id) : null,
    student && !s.teaches && user.role !== "ADMIN" ? db.rating.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }) : null,
  ]);
  const canRate = student && !s.teaches && user.role !== "ADMIN" && s.done.size > 0;
  const syllabus = <Syllabus slug={course.slug} modules={course.modules} current={l.id} done={s.done} />;
  const files = l.resources.length > 0 && (
    <ul className="max-w-prose border-t border-line">{l.resources.map((r) => <li key={r.id} className="border-b border-line"><a href={`/api/archivos/${r.asset.id}`} className="flex items-center gap-3 py-3 hover:text-action"><Download aria-hidden className="size-5 shrink-0" /><span className="min-w-0 flex-1 break-words">{r.asset.name}</span><span className="num text-sm text-soft">{fileSize(r.asset.size)}</span></a></li>)}</ul>
  );
  const tabs = [
    ...(l.type !== "TEXT" && l.content ? [{ id: "apuntes", title: "Apuntes", content: <div className="max-w-prose"><RichText text={l.content} /></div> }] : []),
    ...(l.type !== "FILE" && files ? [{ id: "archivos", title: `Archivos (${l.resources.length})`, content: files }] : []),
    { id: "preguntas", title: threads.length ? `Preguntas (${threads.length})` : "Preguntas", content: <div className="space-y-7"><AskForm lesson={l.id} />{threads.length ? <div>{threads.map((t) => <Thread key={t.id} thread={threadView(t, user.id)} teaches={s.teaches} />)}</div> : <p className="text-soft">Nadie ha preguntado en esta clase. Si algo no quedó claro, probablemente no seas la única persona.</p>}</div> },
    ...(student ? [{ id: "notas", title: notes.length ? `Notas (${notes.length})` : "Notas", content: <Notes lesson={l.id} hasVideo={Boolean(l.videoId)} notes={notes.map(({ id, body, atSec }) => ({ id, body, atSec }))} /> }] : []),
    ...(canRate ? [{ id: "resena", title: "Reseña", content: <RatingForm course={course.id} initial={rating && { stars: rating.stars, comment: rating.comment }} /> }] : []),
  ];
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_23rem]">
      {student && <Visit lesson={l.id} />}
      <div className="min-w-0">
        {!student && <p className="bg-tint px-4 py-3 text-center">Ves el curso como instructor o administrador: tu avance no se registra. <Link className="link" href={`/instructor/cursos/${course.id}/temario/${l.id}`}>Editar clase</Link></p>}
        {l.videoId && <div className="sala max-lg:sticky max-lg:top-0 max-lg:z-20"><VideoPlayer key={l.id} lesson={l.id} src={`/api/archivos/${l.videoId}`} captions={l.captionsId ? `/api/archivos/${l.captionsId}` : undefined} start={progress?.positionSec ?? 0} record={student} mark={student ? user.email : undefined} next={next} /></div>}
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 lg:py-10">
          <p className="text-soft lg:hidden"><Link className="link" href="/aprender">Mi aprendizaje</Link></p>
          <h1 className="mt-2 text-3xl sm:text-4xl lg:mt-0">{l.title}</h1>
          <details className="sala mt-6 rounded-md lg:hidden"><summary className="flex items-center justify-between gap-4 px-4 py-3.5 font-semibold">Temario<span className="num text-sm font-normal text-soft">Clase {index + 1} de {s.lessons.length}</span></summary><div className="px-1 pb-3">{syllabus}</div></details>
          {l.type === "TEXT" && <div className="mt-7 max-w-prose text-lg leading-relaxed"><RichText text={l.content} /></div>}
          {l.type === "FILE" && files && <div className="mt-7">{files}</div>}
          {quiz && <div className="mt-7"><Quiz key={l.id} lesson={l.id} quiz={quiz} next={next} preview={!student} /></div>}
          <div className="mt-9 flex flex-wrap items-start justify-between gap-4 border-t border-line pt-6">
            {student && l.type !== "QUIZ" ? <DoneButton key={l.id} lesson={l.id} done={s.done.has(l.id)} next={next} /> : next ? <ButtonLink kind="secondary" href={next.href}>{l.type === "QUIZ" && !s.done.has(l.id) && student ? "Saltar" : "Siguiente clase"}</ButtonLink> : <span />}
            {previous && <Link className="link py-3 text-soft" href={previous.href}>Clase anterior</Link>}
          </div>
          {s.certificate && !s.certificate.revokedAt ? <p className="mt-6 rounded-md bg-tint px-4 py-3">Completaste este curso. <Link className="link font-semibold" href={`/certificados/${s.certificate.code}`}>Ver mi certificado</Link></p>
            : student && s.progress.complete && !s.enrollment?.completedAt && <div className="mt-6 flex flex-wrap items-center gap-4 rounded-md bg-tint px-4 py-3"><p>Terminaste todas las clases obligatorias.</p><ClaimCertificate course={course.id} /></div>}
          <div className="mt-10"><Tabs key={l.id} label="Material de la clase" tabs={tabs} /></div>
        </div>
      </div>
      <aside aria-label="Temario" className="sala hidden lg:block">
        <div className="sticky top-0 flex max-h-dvh flex-col">
          <div className="border-b border-line px-5 pb-5 pt-6"><Link className="link text-sm text-soft" href="/aprender">Mi aprendizaje</Link><h2 className="mb-4 mt-2 text-xl">{course.title}</h2>{student && <Progress value={s.progress} label="Avance del curso" />}</div>
          <SyllabusNav current={l.id}>{syllabus}</SyllabusNav>
        </div>
      </aside>
    </div>
  );
}
