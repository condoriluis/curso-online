import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { plural } from "@/modules/format";
import { CategoryForm } from "@/ui/instructor-forms";
import { PageTitle } from "@/ui/kit";

export const metadata = { title: "Categorías" };

export default async function Categories() {
  await requireAdmin("/admin/categorias");
  const rows = await db.category.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }], include: { _count: { select: { courses: true } } } });
  const parents = rows.filter((c) => !c.parentId);
  const list = parents.flatMap((p) => [p, ...rows.filter((c) => c.parentId === p.id)]);
  return (
    <>
      <PageTitle title="Categorías">Hay dos niveles: categorías principales y subcategorías. Cambiar el nombre no cambia la dirección de la página.</PageTitle>
      <ul className="border-t border-line">{list.map((c) => (
        <li key={c.id} className="border-b border-line">
          <details><summary className={`flex items-baseline justify-between gap-4 py-4 hover:text-action ${c.parentId ? "pl-7" : "font-display text-xl font-semibold"}`}>{c.name}<span className="num font-sans text-sm font-normal text-soft">{plural(c._count.courses, "curso", "cursos")}</span></summary><div className="pb-7 pt-2"><CategoryForm category={c} parents={parents} /></div></details>
        </li>
      ))}</ul>
      <h2 className="mb-5 mt-12 text-2xl">Nueva categoría</h2>
      <CategoryForm parents={parents} />
    </>
  );
}
