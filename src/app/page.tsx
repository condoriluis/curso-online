import Form from "next/form";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { categoryTree, homeData } from "@/modules/catalog/queries";
import { duration, plural } from "@/modules/format";
import { CourseCard, tone } from "@/ui/course";
import { plansOnSale } from "@/modules/sales/queries";
import { Plans } from "@/ui/sales/plans";
import { buttonClass, inputClass } from "@/ui/kit";

const questions = [
  ["¿Necesito experiencia previa?", "Depende del curso. Cada ficha indica el nivel y qué conviene saber antes de empezar."],
  ["¿Puedo ver algo antes de decidir?", "Sí. Los cursos tienen una clase de muestra que puedes leer sin crear una cuenta."],
  ["¿Puedo estudiar desde el teléfono?", "Sí. Todo el sitio funciona en teléfono, tableta y computadora."],
  ["¿Cómo pago?", "En bolivianos, con QR o transferencia desde tu banco. Envías el comprobante y te damos acceso cuando confirmamos el pago."],
  ["¿Puedo enseñar aquí?", "Sí. Envía una solicitud con tu tema y experiencia; revisamos cada una antes de abrir el panel de instructor."],
];

export default async function Home() {
  const [{ featured, instructors, reviews }, categories, plans] = await Promise.all([homeData(), categoryTree(), plansOnSale()]);
  const lead = featured[0];
  return (
    <>
      <section className="border-b border-line bg-panel">
        <div className="wrap grid items-center gap-12 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
          <div>
            <h1 className="text-[clamp(2.6rem,6.5vw,4.6rem)] leading-[0.98]">Aprende haciendo algo que puedas mostrar</h1>
            <p className="mt-6 max-w-[34rem] text-lg text-soft">Cada curso es un proyecto completo. Mira el temario, prueba una clase y avanza a tu ritmo.</p>
            <Form action="/cursos" role="search" className="mt-8 flex max-w-[34rem] gap-2">
              <label htmlFor="buscar" className="sr-only">Buscar cursos</label>
              <input id="buscar" name="q" type="search" maxLength={80} placeholder="¿Qué quieres aprender?" className={inputClass} />
              <button className={buttonClass()}><Search aria-hidden className="size-5" />Buscar</button>
            </Form>
          </div>
          {lead && (
            <Link href={`/cursos/${lead.slug}`} data-tone={tone(lead.category)} className="cover group block rounded-md p-6 sm:p-9">
              <span className="block font-display text-2xl font-semibold leading-tight sm:text-3xl">{lead.title}</span>
              <ol className="num mt-7 font-display text-lg sm:text-xl">
                {lead.modules.map((m, i) => (
                  <li key={i} className="flex gap-5 border-t border-white/25 py-3"><span className="text-white/75">{String(i + 1).padStart(2, "0")}</span>{m.title}</li>
                ))}
              </ol>
              <span className="num mt-5 flex items-center justify-between gap-4 border-t border-white/25 pt-5">
                {plural(lead.lessonCount, "clase", "clases")}, {duration(lead.durationSec)}
                <span className="inline-flex items-center gap-2 font-semibold">Ver curso <ArrowRight aria-hidden className="size-5" /></span>
              </span>
            </Link>
          )}
        </div>
      </section>

      <section className="wrap pt-16" aria-labelledby="temas">
        <h2 id="temas" className="text-3xl">Elige un tema</h2>
        <ul className="mt-6 grid border-t border-line md:grid-cols-2 md:gap-x-12">
          {categories.map((c) => (
            <li key={c.id} className="border-b border-line">
              <Link href={`/categorias/${c.slug}`} className="group flex items-baseline justify-between gap-4 py-5">
                <span><span className="font-display text-2xl font-semibold group-hover:text-action">{c.name}</span><span className="mt-1 block text-soft">{c.description}</span></span>
                <span className="num shrink-0 text-soft">{plural(c.total, "curso", "cursos")}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {featured.length > 1 && (
        <section className="wrap pt-20" aria-labelledby="destacados">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="destacados" className="text-3xl">Cursos destacados</h2>
            <Link href="/cursos" className="link font-semibold">Ver todos los cursos</Link>
          </div>
          <div className="mt-7 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{featured.slice(1).map((c) => <CourseCard key={c.id} course={c} />)}</div>
        </section>
      )}

      {plans.length > 0 && (
        <section className="wrap pt-20" aria-labelledby="planes"><h2 id="planes" className="mb-6 text-3xl">Todos los cursos incluidos, un solo pago</h2><Plans plans={plans} action="Suscribirme" /></section>
      )}

      {instructors.length > 0 && (
        <section className="wrap pt-20" aria-labelledby="docentes">
          <h2 id="docentes" className="text-3xl">Quién enseña</h2>
          <ul className="mt-7 grid gap-10 md:grid-cols-3">
            {instructors.map((i) => (
              <li key={i.id} className="border-t-2 border-ink pt-4">
                <h3 className="text-xl"><Link className="hover:text-action" href={`/instructores/${i.slug}`}>{i.user.name}</Link></h3>
                <p className="text-soft">{i.headline}</p>
                {i.bio && <p className="mt-3">{i.bio}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviews.length > 0 && (
        <section className="wrap pt-20" aria-labelledby="resenas">
          <h2 id="resenas" className="text-3xl">Lo que cuentan quienes estudian</h2>
          <ul className="mt-7 grid gap-10 md:grid-cols-3">
            {reviews.map((r) => (
              <li key={r.id}>
                <blockquote className="font-display text-xl leading-snug">“{r.comment}”</blockquote>
                <p className="mt-4 text-soft">{r.user.name}, en <Link className="link" href={`/cursos/${r.course.slug}`}>{r.course.title}</Link></p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="wrap grid gap-8 pt-20 lg:grid-cols-[1fr_1.6fr]" aria-labelledby="preguntas">
        <h2 id="preguntas" className="text-3xl">Preguntas frecuentes</h2>
        <div className="border-t border-line">
          {questions.map(([q, a]) => (
            <details key={q} className="group border-b border-line">
              <summary className="flex items-center justify-between gap-4 py-4 text-lg font-semibold">{q}<span aria-hidden className="text-2xl font-normal text-action group-open:rotate-45">+</span></summary>
              <p className="max-w-prose pb-5 text-soft">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
