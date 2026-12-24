import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { env } from "@/env";
import { currentUser } from "@/modules/auth/session";
import { levels } from "@/modules/catalog/filters";
import { getCourse } from "@/modules/catalog/queries";
import { date, duration, money, plural } from "@/modules/format";
import { CourseCover, Stars, tone } from "@/ui/course";
import { Cover } from "@/ui/weave";
import { lessonTypes } from "@/ui/editor/lesson-types";
import { canEdit } from "@/modules/authoring/service";
import { myEnrollment } from "@/modules/learning/queries";
import { mySubscription, plansOnSale, settings } from "@/modules/sales/queries";
import { canSell } from "@/modules/sales/settings";
import { Report } from "@/ui/moderation";
import { site } from "@/modules/site/queries";
import { Buy, StartIncluded } from "@/ui/sales/buttons";
import { Enroll } from "@/ui/learn/buttons";
import { ButtonLink, Paragraphs, Tag } from "@/ui/kit";

type Props = { params: Promise<{ slug: string }> };
const load = async (params: Props["params"]) => (await getCourse((await params).slug, await currentUser())) ?? notFound();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load(params);
  return {
    title: c.title,
    description: c.subtitle,
    alternates: { canonical: `/cursos/${c.slug}` },
    openGraph: { title: c.title, description: c.subtitle, url: `/cursos/${c.slug}`, ...(c.coverId && { images: [`/api/archivos/${c.coverId}`] }) },
    robots: c.status === "PUBLISHED" && c.instructors.some((i) => i.isOwner && i.user.status === "ACTIVE") ? undefined : { index: false },
  };
}

export default async function CoursePage({ params }: Props) {
  const c = await load(params);
  const user = await currentUser();
  const editor = canEdit(user, c);
  const standing = user && (await myEnrollment(user.id, c));
  const [sub, plans, sales] = await Promise.all([user && mySubscription(user.id), plansOnSale(), settings()]);
  const brand = await site();
  const open = c.price > 0 && canSell(sales) && sales.sellCourses, included = c.price > 0 && c.inSubscription;
  const subscribed = Boolean(sub) && sub!.state !== "ENDED";
  const preview = c.modules.flatMap((m) => m.lessons).find((l) => l.isPreview);
  const closed = c.instructors.find((i) => i.isOwner)?.user.status !== "ACTIVE";
  const url = `${env().APP_URL}/cursos/${c.slug}`;
  const data = {
    "@context": "https://schema.org", "@type": "Course", name: c.title, description: c.subtitle, url, inLanguage: "es",
    provider: { "@type": "Organization", name: brand.name, url: env().APP_URL },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: `PT${Math.round(c.durationSec / 60)}M`, instructor: c.instructors.map((i) => ({ "@type": "Person", name: i.user.name })) },
    ...(c.ratingCount && { aggregateRating: { "@type": "AggregateRating", ratingValue: c.ratingAvg.toFixed(1), reviewCount: c.ratingCount } }),
  };
  return (
    <article>
      {c.status === "PUBLISHED" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />}
      {c.status !== "PUBLISHED" && <p className="bg-tint py-3 text-center">Vista previa: este curso no está publicado y solo lo ven sus instructores y administradores.</p>}
      <Cover tone={tone(c.category)} seed={c.slug} tall>
          <Link href={`/categorias/${c.category.slug}`} className="underline underline-offset-4">{c.category.name}</Link>
          <h1 className="mt-3 max-w-4xl text-[clamp(2.3rem,5vw,3.9rem)] leading-none">{c.title}</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/90 sm:text-xl">{c.subtitle}</p>
          <p className="mt-6">Con {c.instructors.map((i, n) => (
            <span key={i.userId}>{n > 0 && " y "}{i.user.instructor?.status === "ACTIVE" ? <Link className="font-semibold underline underline-offset-4" href={`/instructores/${i.user.instructor.slug}`}>{i.user.name}</Link> : i.user.name}</span>
          ))}</p>
      </Cover>

      <div className="wrap grid gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-16 lg:py-14">
        <aside aria-label="Resumen del curso" className="lg:relative lg:order-2 lg:-mt-40">
          <div className="rounded-md border border-line bg-panel p-6 lg:shadow-[0_12px_40px_-12px_rgb(0_0_0/0.35)] lg:sticky lg:top-6">
            {c.coverId && <CourseCover course={c} className="-mt-6 mb-6 -ml-6 aspect-[16/10] w-[calc(100%+3rem)] max-w-none rounded-t-md" />}
            <p className="num font-display text-4xl font-bold">{money(c.price, c.currency)}</p>
            {c.price > 0 && <p className="mt-1 text-soft">{sales.sellCourses ? "Pago único, acceso permanente" : "Disponible con la suscripción"}</p>}
            <div className="mt-5">{standing === "ACTIVE" ? <ButtonLink className="w-full" href={`/aprender/${c.slug}`}>Continuar el curso</ButtonLink>
              : editor ? <ButtonLink className="w-full" kind="secondary" href={c.lessonCount ? `/aprender/${c.slug}` : `/instructor/cursos/${c.id}`}>{c.lessonCount ? "Ver como alumno" : "Abrir editor"}</ButtonLink>
              : standing === "REVOKED" ? <p className="text-soft">Se retiró tu acceso a este curso. Escribe a la administración para recuperarlo.</p>
              : closed ? <p className="text-soft">Este curso ya no admite alumnos nuevos.</p>
              : included && subscribed ? <StartIncluded course={c.id} slug={c.slug} />
              : c.price > 0 ? (open ? (user ? <Buy course={c.id} /> : <ButtonLink className="w-full" href={`/ingresar?next=/cursos/${c.slug}`}>Ingresar para comprar</ButtonLink>) : sales.sellCourses ? <p className="text-soft">Las compras abren pronto.</p> : <ButtonLink className="w-full" href="/planes">Ver planes para estudiarlo</ButtonLink>)
              : user ? <Enroll course={c.id} /> : <ButtonLink className="w-full" href={`/ingresar?next=/cursos/${c.slug}`}>Ingresar para inscribirme</ButtonLink>}</div>
            {standing === "LAPSED" && <p className="mt-3 text-sm">Tu suscripción terminó. Tu avance sigue guardado.</p>}
            {included && !closed && !subscribed && !editor && standing !== "ACTIVE" && plans.length > 0 && <p className="mt-3 text-sm text-soft">También está incluido en <Link className="link" href="/planes">la suscripción</Link>.</p>}
            {preview && standing !== "ACTIVE" && <ButtonLink className="mt-3 w-full" kind={c.price > 0 && !open ? "primary" : "secondary"} href={`/cursos/${c.slug}/muestra/${preview.id}`}>Ver clase de muestra</ButtonLink>}
            <dl className="num mt-5 border-t border-line">
              {[["Nivel", levels[c.level]], ["Clases", c.lessonCount], ["Duración", duration(c.durationSec)]].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-line py-2.5 last:border-0 last:pb-0"><dt className="text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>
              ))}
            </dl>
            {c.demoUrl && <a className="link mt-4 inline-block" href={c.demoUrl} target="_blank" rel="noopener noreferrer">Ver demo del proyecto</a>}
          </div>
        </aside>

        <div className="min-w-0 space-y-14">
          {c.trailerId && <video controls preload="metadata" src={`/api/archivos/${c.trailerId}`} aria-label="Video de presentación" className="aspect-video w-full rounded-md bg-black" />}
          <section><h2 className="text-3xl">Al terminar podrás</h2>
            <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">{c.outcomes.map((o) => <li key={o} className="flex gap-3"><Check aria-hidden className="mt-0.5 size-5 shrink-0 text-action" />{o}</li>)}</ul>
          </section>

          <section><h2 className="text-3xl">Temario</h2>
            <p className="num mt-1 text-soft">{plural(c.modules.length, "módulo", "módulos")}, {plural(c.lessonCount, "clase", "clases")}</p>
            <div className="mt-5 border-t-2 border-ink">
              {c.modules.map((m, i) => (
                <details key={m.id} open={i === 0} className="group border-b border-line">
                  <summary className="num flex items-baseline gap-4 py-4 sm:gap-6">
                    <span className="w-6 font-display text-2xl font-bold text-action">{i + 1}</span>
                    <h3 className="flex-1 text-xl">{m.title}</h3>
                    <span className="text-sm text-soft">{plural(m.lessons.length, "clase", "clases")}</span>
                    <span aria-hidden className="text-xl text-action group-open:rotate-45">+</span>
                  </summary>
                  <ul className="num pb-4 pl-10 sm:pl-12">
                    {m.lessons.map((l) => (
                      <li key={l.id} className="flex items-baseline justify-between gap-4 py-2">
                        <span>{l.isPreview || editor ? <Link className="link" href={`/cursos/${c.slug}/muestra/${l.id}`}>{l.title}</Link> : l.title}{l.isPreview && <span className="ml-3"><Tag strong>Muestra</Tag></span>}</span>
                        <span className="shrink-0 text-sm text-soft">{lessonTypes[l.type]}, {duration(l.durationSec)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>

          <section className="max-w-prose"><h2 className="mb-4 text-3xl">Sobre el curso</h2><Paragraphs text={c.description} /></section>
          {c.requirements.length > 0 && <section><h2 className="mb-4 text-3xl">Antes de empezar</h2><ul className="list-disc space-y-1 pl-5">{c.requirements.map((r) => <li key={r}>{r}</li>)}</ul></section>}

          <section><h2 className="text-3xl">Quién enseña</h2>
            <ul className="mt-5 grid gap-8 sm:grid-cols-2">{c.instructors.map((i) => (
              <li key={i.userId} className="border-t border-line pt-4"><h3 className="text-xl">{i.user.instructor?.status === "ACTIVE" ? <Link className="link" href={`/instructores/${i.user.instructor.slug}`}>{i.user.name}</Link> : i.user.name}</h3><p className="text-soft">{i.user.instructor?.headline}</p></li>
            ))}</ul>
          </section>

          <section><h2 className="text-3xl">Reseñas</h2>
            <p className="mt-2 text-lg"><Stars avg={c.ratingAvg} count={c.ratingCount} /></p>
            {c.ratings.length > 0 && <ul className="mt-5 border-t border-line">{c.ratings.map((r) => (
              <li key={r.id} className="border-b border-line py-5"><p>{r.comment}</p><p className="num mt-2 text-sm text-soft">{r.user.name}, {r.stars} de 5, {date(r.createdAt)}</p>{user && r.userId !== user.id && <div className="mt-1"><Report type="RATING" target={r.id} /></div>}</li>
            ))}</ul>}
          </section>
        </div>
      </div>
    </article>
  );
}
