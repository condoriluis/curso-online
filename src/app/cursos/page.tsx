import type { Metadata } from "next";
import { catalogUrl, parseFilters, type RawParams } from "@/modules/catalog/filters";
import { categoryTree, searchCourses } from "@/modules/catalog/queries";
import { plural } from "@/modules/format";
import { CourseCard } from "@/ui/course";
import { Cover } from "@/ui/weave";
import { FilterBar } from "@/ui/filters";
import { ButtonLink, Empty, Pager } from "@/ui/kit";

type Props = { searchParams: Promise<RawParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseFilters(await searchParams);
  return {
    title: f.q ? `Cursos sobre “${f.q}”` : "Cursos",
    description: "Encuentra cursos por tema, nivel, duración y precio.",
    alternates: { canonical: catalogUrl({ pagina: f.pagina }) },
    robots: f.q ? { index: false } : undefined,
  };
}

export default async function Catalog({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const [result, categories] = await Promise.all([searchCourses(filters), categoryTree()]);
  return (
    <><Cover tone={0} seed="catalogo"><h1 className="text-4xl sm:text-6xl">{filters.q ? <>Resultados para “{filters.q}”</> : "Todos los cursos"}</h1></Cover>
    <div className="wrap py-8 lg:py-10">
      <FilterBar filters={filters} categories={categories} />
      {result.total ? (
        <>
          <p role="status" className="num mt-6 text-soft">{plural(result.total, "curso", "cursos")}</p>
          <div className="mt-6 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{result.courses.map((c) => <CourseCard key={c.id} course={c} heading="h2" />)}</div>
          <Pager page={result.page} pages={result.pages} url={(pagina) => catalogUrl({ ...filters, pagina })} />
        </>
      ) : (
        <div className="mt-10"><Empty title="No encontramos cursos así" action={<ButtonLink kind="secondary" href="/cursos">Ver todos los cursos</ButtonLink>}>Prueba con una palabra más corta o quita alguno de los filtros.</Empty></div>
      )}
    </div></>
  );
}
