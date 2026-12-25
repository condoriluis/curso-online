import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Download } from "lucide-react";
import { currentUser } from "@/modules/auth/session";
import { getLesson } from "@/modules/catalog/queries";
import { fileSize, plural } from "@/modules/format";
import { ButtonLink } from "@/ui/kit";
import { inline, RichText } from "@/ui/rich-text";

type Props = { params: Promise<{ slug: string; lesson: string }> };

export const metadata: Metadata = { title: "Vista de la clase", robots: { index: false } };

export default async function LessonView({ params }: Props) {
  const { slug, lesson: id } = await params;
  const l = (await getLesson(slug, id, await currentUser())) ?? notFound();
  return (
    <article className="wrap max-w-4xl py-10 lg:py-12">
      <p className="text-soft">{l.isPreview ? "Clase de muestra de " : "Vista previa de una clase de "}<Link className="link" href={`/cursos/${slug}`}>{l.module.course.title}</Link></p>
      <h1 className="mt-3 text-4xl sm:text-5xl">{l.title}</h1>
      {l.videoId && <video controls controlsList="nodownload" preload="metadata" src={`/api/archivos/${l.videoId}`} className="mt-8 aspect-video w-full rounded-md bg-black">{l.captionsId && <track kind="captions" srcLang="es" label="Español" src={`/api/archivos/${l.captionsId}`} />}</video>}
      {l.content && <div className="mt-8 max-w-prose text-lg leading-relaxed"><RichText text={l.content} /></div>}
      {l.quiz && (l.editor ? (
        <ol className="mt-8 space-y-7">{l.quiz.questions.map((q, i) => <li key={q.id}><h2 className="text-xl">{i + 1}. {inline(q.text)}</h2><ul className="mt-3 space-y-1.5">{q.options.map((o) => <li key={o.id} className={`flex gap-2 ${o.isCorrect ? "font-semibold text-action" : ""}`}>{o.isCorrect ? <Check aria-label="Correcta:" className="mt-0.5 size-5 shrink-0" /> : <span aria-hidden className="w-5" />}<span>{inline(o.text)}</span></li>)}</ul>{q.explanation && <p className="mt-2 text-soft">{inline(q.explanation)}</p>}</li>)}</ol>
      ) : <p className="mt-8 text-lg">Este cuestionario tiene {plural(l.quiz.questions.length, "pregunta", "preguntas")}. Lo respondes al inscribirte.</p>)}
      {l.resources.length > 0 && <section className="mt-10"><h2 className="mb-3 text-2xl">Archivos</h2><ul className="border-t border-line">{l.resources.map((r) => <li key={r.id} className="border-b border-line"><a href={`/api/archivos/${r.asset.id}`} className="flex items-center gap-3 py-3 hover:text-action"><Download aria-hidden className="size-5 shrink-0" /><span className="min-w-0 flex-1 break-words">{r.asset.name}</span><span className="num text-sm text-soft">{fileSize(r.asset.size)}</span></a></li>)}</ul></section>}
      <div className="mt-10 flex flex-wrap gap-3"><ButtonLink kind="secondary" href={`/cursos/${slug}`}>Volver al temario</ButtonLink>{l.editor && <ButtonLink kind="secondary" href={`/instructor/cursos/${l.module.course.id}/temario/${l.id}`}>Editar clase</ButtonLink>}</div>
    </article>
  );
}
