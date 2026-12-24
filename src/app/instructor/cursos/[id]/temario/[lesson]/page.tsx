import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { editorCourse } from "@/modules/authoring/page";
import { db } from "@/modules/db";
import { duration, fileSize } from "@/modules/format";
import { DeleteLesson, RemoveAsset } from "@/ui/editor/course-buttons";
import { LessonForm } from "@/ui/editor/forms";
import { lessonTypes } from "@/ui/editor/lesson-types";
import { QuizEditor } from "@/ui/editor/quiz";
import { Uploader } from "@/ui/editor/uploader";
import { ButtonLink } from "@/ui/kit";

export const metadata: Metadata = { title: "Clase" };

export default async function LessonPage({ params }: { params: Promise<{ id: string; lesson: string }> }) {
  const { id, lesson: lessonId } = await params;
  const { course, locked, live } = await editorCourse(id);
  const l = await db.lesson.findFirst({
    where: { id: lessonId, module: { courseId: id } },
    include: { module: true, video: true, captions: true, resources: { orderBy: { createdAt: "asc" }, include: { asset: true } }, quiz: { include: { questions: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } } } } },
  });
  if (!l) notFound();
  const preview = `/cursos/${course.slug}/muestra/${l.id}`;
  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><Link className="link text-soft" href={`/instructor/cursos/${id}/temario`}>Volver al temario</Link><h2 className="mt-2 text-2xl">{l.title}</h2><p className="text-soft">{lessonTypes[l.type]} en {l.module.title}</p></div><ButtonLink small kind="secondary" href={preview}>Vista previa</ButtonLink></div>
      {locked ? <p>El curso está en revisión. Usa la vista previa para ver la clase.</p> : (
        <>
          {l.type === "VIDEO" && <section><h3 className="mb-4 text-xl">Video</h3>
            {l.video && <div className="mb-4 space-y-3"><video key={l.video.id} controls preload="metadata" src={`/api/archivos/${l.video.id}`} className="aspect-video w-full rounded-md bg-black">{l.captionsId && <track kind="captions" srcLang="es" label="Español" src={`/api/archivos/${l.captionsId}`} />}</video><div className="flex flex-wrap items-center justify-between gap-3"><p className="num text-soft">{l.video.name}, {duration(l.durationSec)}, {fileSize(l.video.size)}</p><RemoveAsset course={id} id={l.video.id} name={l.video.name} /></div></div>}
            <Uploader course={id} slot="video" lesson={l.id} label={l.video ? "Cambiar video" : "Subir video"} hint="MP4 con H.264, o WebM. También puedes arrastrarlo aquí." />
            <h4 className="mt-7 font-semibold">Subtítulos</h4><p className="mb-3 text-soft">Ayudan a quien no puede oír el video o lo ve sin sonido.</p>
            {l.captions && <p className="mb-3 flex flex-wrap items-center justify-between gap-3"><span>{l.captions.name}</span><RemoveAsset course={id} id={l.captions.id} name={l.captions.name} /></p>}
            <Uploader course={id} slot="captions" lesson={l.id} label={l.captions ? "Cambiar subtítulos" : "Subir subtítulos"} hint="SRT o VTT, en español." /></section>}
          {l.type === "QUIZ" && <section><h3 className="mb-5 text-xl">Preguntas</h3><QuizEditor course={id} lesson={l.id} live={live} initial={{ passPct: String(l.quiz?.passPct ?? 70), maxAttempts: l.quiz?.maxAttempts ? String(l.quiz.maxAttempts) : "", shuffle: l.quiz?.shuffle ?? false, questions: (l.quiz?.questions ?? []).map((q) => ({ key: q.id, text: q.text, explanation: q.explanation, options: q.options.map((o) => ({ key: o.id, text: o.text, isCorrect: o.isCorrect })) })) }} /></section>}
          <section><h3 className="mb-5 text-xl">Datos de la clase</h3><LessonForm course={id} lesson={l.id} type={l.type} live={live} initial={{ title: l.title, content: l.content, minutes: String(Math.round(l.durationSec / 60)), isPreview: l.isPreview, isRequired: l.isRequired, isVisible: l.isVisible }} /></section>
          <section><h3 className="text-xl">Archivos para descargar</h3><p className="mb-4 mt-1 text-soft">{l.type === "FILE" ? "Esta clase necesita al menos uno." : "Opcionales: código, plantillas o lecturas."}</p>
            {l.resources.length > 0 && <ul className="mb-4 border-t border-line">{l.resources.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3"><a className="link min-w-0 break-words" href={`/api/archivos/${r.assetId}`}>{r.asset.name}</a><span className="flex items-center gap-4"><span className="num text-sm text-soft">{fileSize(r.asset.size)}</span><RemoveAsset course={id} id={r.assetId} name={r.asset.name} /></span></li>)}</ul>}
            <Uploader course={id} slot="resource" lesson={l.id} label="Subir archivo" hint="PDF, ZIP, Office o texto, hasta 100 MB." /></section>
          <section className="border-t border-line pt-6"><DeleteLesson course={id} id={l.id} title={l.title} /></section>
        </>
      )}
    </div>
  );
}
