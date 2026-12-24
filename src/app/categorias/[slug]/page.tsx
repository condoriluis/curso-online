import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalogUrl, parseFilters, type RawParams } from "@/modules/catalog/filters";
import { categoryTree, searchCourses } from "@/modules/catalog/queries";
import { CourseCard } from "@/ui/course";
import { ButtonLink, Empty, Pager } from "@/ui/kit";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> };

async function find(slug: string) {
  const tree = await categoryTree();
  for (const c of tree) {
    if (c.slug === slug) return { ...c, parent: null };
    const child = c.children.find((x) => x.slug === slug);
    if (child) return { ...child, children: [], parent: c };
  }
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await find((await params).slug);
  return { title: `Cursos de ${c.name}`, description: c.description || undefined, alternates: { canonical: `/categorias/${c.slug}` } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = await find((await params).slug);
  const { pagina } = parseFilters(await searchParams);
  const result = await searchCourses({ categoria: category.slug, orden: "recientes", pagina, q: undefined });
  return (
    <div className="wrap py-10 lg:py-14">
      {category.parent && <Link className="link text-soft" href={`/categorias/${category.parent.slug}`}>{category.parent.name}</Link>}
      <h1 className="mt-1 text-4xl sm:text-5xl">{category.name}</h1>
      {category.description && <p className="mt-3 text-lg text-soft">{category.description}</p>}
      {category.children.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2">
          {category.children.map((c) => <li key={c.id}><ButtonLink small kind="secondary" href={`/categorias/${c.slug}`}>{c.name}</ButtonLink></li>)}
        </ul>
      )}
      <div className="mt-10">
        {result.total ? (
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{result.courses.map((c) => <CourseCard key={c.id} course={c} heading="h2" />)}</div>
        ) : (
          <Empty title="Todavía no hay cursos en este tema" action={<ButtonLink kind="secondary" href="/cursos">Ver todos los cursos</ButtonLink>}>Estamos preparando los primeros. Mientras tanto, mira el resto del catálogo.</Empty>
        )}
        <Pager page={result.page} pages={result.pages} url={(p) => catalogUrl({ pagina: p }, `/categorias/${category.slug}`)} />
      </div>
    </div>
  );
}
