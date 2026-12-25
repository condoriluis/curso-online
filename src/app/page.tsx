import Form from "next/form";
import Link from "next/link";
import { ArrowRight, Check, Play, Search } from "lucide-react";
import { categoryTree, homeData } from "@/modules/catalog/queries";
import { duration, money, plural } from "@/modules/format";
import { CourseCard, tone } from "@/ui/course";
import { plansOnSale } from "@/modules/sales/queries";
import { site } from "@/modules/site/queries";
import { Plans } from "@/ui/sales/plans";
import { Strip, Weave } from "@/ui/weave";
import { buttonClass, inputClass } from "@/ui/kit";

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();
const Author = ({ review: r }: { review: Awaited<ReturnType<typeof homeData>>["reviews"][number] }) => <p className="mt-4 text-white/90">{r.user.name}, en <Link className="underline underline-offset-4" href={`/cursos/${r.course.slug}`}>{r.course.title}</Link></p>;

export default async function Home() {
  const [{ featured, instructors, reviews }, categories, plans, s] = await Promise.all([homeData(), categoryTree(), plansOnSale(), site()]);
  const lead = featured[0], [quote, ...others] = reviews;
  const topics = categories.filter((c) => c.total > 0);
  return (
    <>
      <section className="cover relative" data-tone="0">
        <Weave seed="fachada" tone={0} cols={40} rows={40} className="absolute inset-y-0 right-0 hidden h-full w-[44%] lg:block" />
        <div className="wrap grid lg:min-h-[36rem] lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-x-[9rem]">
          <div className="self-center py-12 lg:py-20">
            <h1 className="max-w-[12ch] text-[clamp(2.7rem,6.4vw,5rem)] font-extrabold leading-[0.95]">{s.heroTitle}</h1>
            <p className="mt-6 max-w-[30rem] text-lg text-white/90">{s.heroText}</p>
            <Form action="/cursos" role="search" className="mt-8 flex max-w-[30rem] gap-2">
              <label htmlFor="buscar" className="sr-only">Buscar cursos</label>
              <input id="buscar" name="q" type="search" maxLength={80} placeholder="¿Qué quieres aprender?" className={`${inputClass} border-transparent`} />
              <button className={buttonClass("spark")}><Search aria-hidden className="size-5" />Buscar</button>
            </Form>
          </div>
          {lead && (
            <Link href={`/cursos/${lead.slug}`} className="group relative mb-12 block self-end rounded-md bg-panel p-6 text-ink lg:mb-14 lg:shadow-[0_16px_50px_-12px_rgb(0_0_0/0.5)]">
              <span className="num font-semibold text-action">{lead.price ? money(lead.price, lead.currency) : "Curso gratuito"}</span>
              <span className="mt-2 block font-display text-2xl font-bold leading-tight group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{lead.title}</span>
              <span className="mt-2 block text-soft">{lead.subtitle}</span>
              <span className="num mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
                <span className="text-soft">{plural(lead.lessonCount, "clase", "clases")}, {duration(lead.durationSec)}</span>
                <span className="inline-flex items-center gap-2 font-semibold">Ver curso <ArrowRight aria-hidden className="size-5" /></span>
              </span>
            </Link>
          )}
        </div>
        <Strip seed="fachada" tone={0} className="h-8 lg:hidden" />
      </section>

      {topics.length > 0 && <section className="wrap pt-14 lg:pt-20" aria-labelledby="temas">
        <h2 id="temas" className="text-3xl sm:text-4xl">Elige un tema</h2>
        <ul className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
          {topics.map((c) => {
            const t = c.position % 4;
            return (
              <li key={c.id}>
                <Link href={`/categorias/${c.slug}`} data-tone={t} className="cover group flex h-full flex-col overflow-hidden rounded-md">
                  <span className="flex flex-1 flex-col p-4 sm:p-5"><span className="font-display text-xl font-bold leading-tight group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4 sm:text-2xl">{c.name}</span><span className="mt-2 text-white/90 max-sm:hidden">{c.description}</span><span className="num mt-auto pt-4">{plural(c.total, "curso", "cursos")}</span></span>
                  <Weave seed={c.slug} tone={t} cols={40} rows={12} className="h-20 w-full sm:h-24" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>}

      {featured.length > 1 && (
        <section className="wrap pt-16 lg:pt-24" aria-labelledby="destacados">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="destacados" className="text-3xl sm:text-4xl">Cursos destacados</h2>
            <Link href="/cursos" className="link font-semibold">Ver todos los cursos</Link>
          </div>
          <div className="mt-7 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{featured.slice(1).map((c) => <CourseCard key={c.id} course={c} />)}</div>
        </section>
      )}

      {lead && <section className="mt-20 bg-band py-16 lg:mt-28 lg:py-24" aria-labelledby="clase">
        <div className="wrap grid items-center gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
          <div aria-hidden className="sala grid overflow-hidden rounded-md sm:grid-cols-[1fr_15rem]">
            <div>
              <div className="cover grid aspect-video place-items-center" data-tone={tone(lead.category)}>
                <Weave seed={lead.slug} tone={tone(lead.category)} className="col-start-1 row-start-1 size-full" />
                <span className="col-start-1 row-start-1 grid size-16 place-items-center rounded-full bg-[#15181b] text-white"><Play className="ml-1 size-7 fill-current" /></span>
              </div>
              <div className="h-1.5 bg-line"><div className="h-full w-2/5 bg-progress" /></div>
              <div className="p-5"><p className="font-display text-lg font-bold">{lead.modules[1]?.title ?? lead.title}</p><p className="mt-3 border-l-2 border-progress pl-3 text-sm text-soft"><span className="num text-ink">4:12</span> Volver a ver esta parte antes de practicar.</p></div>
            </div>
            <ul className="border-line p-5 max-sm:hidden sm:border-l">
              {lead.modules.map((m, i) => <li key={i} className={`flex items-center gap-3 rounded-md p-2.5 text-sm ${i === 1 ? "bg-tint font-semibold" : "text-soft"}`}><span className={`grid size-5 shrink-0 place-items-center rounded-full border ${i === 0 ? "border-action bg-action text-on-action" : "border-field"}`}>{i === 0 && <Check className="size-3.5" strokeWidth={3} />}</span>{m.title}</li>)}
            </ul>
          </div>
          <div>
            <h2 id="clase" className="text-3xl sm:text-4xl">Estudia a tu ritmo, con quien te responda</h2>
            <dl className="mt-7 space-y-5">
              {[["Sigues donde quedaste", "El video recuerda el minuto y tu avance, en el teléfono o la computadora."], ["Preguntas en cada clase", "Responde quien enseña el curso."], ["Tomas notas en el momento exacto", "Cada nota te lleva de vuelta a esa parte del video."], ["Recibes un certificado", "Cualquiera puede comprobar que es auténtico con su código."]].map(([t, d]) => (
                <div key={t}><dt className="text-lg font-bold">{t}</dt><dd className="text-soft">{d}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </section>}

      {quote && (
        <section className="cover" data-tone="2" aria-labelledby="resenas">
          <div className="wrap grid gap-10 py-16 lg:grid-cols-[1.6fr_1fr] lg:gap-20 lg:py-24">
            <div>
              <h2 id="resenas" className="text-lg font-semibold tracking-normal">Lo que cuentan quienes estudian</h2>
              <blockquote className="mt-5 font-display text-[clamp(1.9rem,4vw,3.2rem)] font-bold leading-[1.08] tracking-tight">“{quote.comment}”</blockquote>
              <Author review={quote} />
            </div>
            {others.length > 0 && <ul className="space-y-8 self-end">{others.map((r) => <li key={r.id} className="border-t border-white/35 pt-5"><blockquote className="text-lg">“{r.comment}”</blockquote><Author review={r} /></li>)}</ul>}
          </div>
        </section>
      )}

      {plans.length > 0 && (
        <section className="wrap pt-16 lg:pt-24" aria-labelledby="planes"><h2 id="planes" className="mb-7 max-w-[18ch] text-3xl sm:text-4xl">Todos los cursos incluidos, un solo pago</h2><Plans plans={plans} action="Suscribirme" /></section>
      )}

      {instructors.length > 0 && (
        <section className="wrap pt-16 lg:pt-24" aria-labelledby="docentes">
          <h2 id="docentes" className="text-3xl sm:text-4xl">Quién enseña</h2>
          <ul className="mt-7 grid gap-10 md:grid-cols-3">
            {instructors.map((i, n) => (
              <li key={i.id}>
                <div aria-hidden className="cover relative h-28 overflow-hidden rounded-md" data-tone={(n + 1) % 4}><Weave seed={i.slug} tone={(n + 1) % 4} cols={40} rows={12} className="size-full" /><span className="cover absolute bottom-0 left-0 grid size-16 place-items-center rounded-tr-md font-display text-2xl font-bold" data-tone={(n + 1) % 4}>{initials(i.user.name)}</span></div>
                <h3 className="mt-4 text-xl"><Link className="hover:underline hover:underline-offset-4" href={`/instructores/${i.slug}`}>{i.user.name}</Link></h3>
                <p className="text-soft">{i.headline}</p>
                {i.bio && <p className="mt-3">{i.bio}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.faqs.length > 0 && <section className="wrap grid gap-8 pt-16 lg:grid-cols-[1fr_1.6fr] lg:pt-24" aria-labelledby="preguntas">
        <h2 id="preguntas" className="text-3xl sm:text-4xl">Preguntas frecuentes</h2>
        <div className="border-t border-line">
          {s.faqs.map(({ q, a }) => (
            <details key={q} className="group border-b border-line">
              <summary className="flex items-center justify-between gap-4 py-4 text-lg font-semibold">{q}<span aria-hidden className="text-2xl font-normal text-action group-open:rotate-45">+</span></summary>
              <p className="max-w-prose pb-5 text-soft">{a}</p>
            </details>
          ))}
        </div>
      </section>}
    </>
  );
}
