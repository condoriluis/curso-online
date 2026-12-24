import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/modules/auth/session";
import { getPreview } from "@/modules/catalog/queries";
import { ButtonLink, Paragraphs } from "@/ui/kit";

type Props = { params: Promise<{ slug: string; lesson: string }> };

export const metadata: Metadata = { title: "Clase de muestra", robots: { index: false } };

export default async function PreviewPage({ params }: Props) {
  const { slug, lesson: id } = await params;
  const lesson = (await getPreview(slug, id, await currentUser())) ?? notFound();
  return (
    <article className="wrap max-w-3xl py-12">
      <p className="text-soft">Clase de muestra de <Link className="link" href={`/cursos/${slug}`}>{lesson.module.course.title}</Link></p>
      <h1 className="mt-3 text-4xl sm:text-5xl">{lesson.title}</h1>
      <div className="mt-8 text-lg leading-relaxed">{lesson.content ? <Paragraphs text={lesson.content} /> : <p>Esta muestra estará disponible pronto.</p>}</div>
      <ButtonLink kind="secondary" className="mt-10" href={`/cursos/${slug}`}>Volver al temario</ButtonLink>
    </article>
  );
}
