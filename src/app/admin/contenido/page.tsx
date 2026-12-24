import Link from "next/link";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date } from "@/modules/format";
import { starters } from "@/modules/site/pages";
import { site } from "@/modules/site/queries";
import { BrandForm, ContactForm, HomeForm, LogoForm } from "@/ui/site/forms";
import { ButtonLink, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Contenido" };

export default async function Content() {
  await requireAdmin("/admin/contenido");
  const [s, pages] = await Promise.all([site(), db.page.findMany({ orderBy: { title: "asc" } })]);
  const missing = Object.entries(starters).filter(([slug]) => !pages.some((p) => p.slug === slug));
  return (
    <div className="space-y-16">
      <section><PageTitle title="Contenido">Los cambios se ven de inmediato en el sitio.</PageTitle><h2 className="mb-5 text-2xl">Marca</h2><div className="space-y-10"><LogoForm key={s.logoId} logo={s.logoId} /><BrandForm site={s} /></div></section>
      <section><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">Páginas</h2><ButtonLink small kind="secondary" href="/admin/contenido/paginas/nueva">Agregar página</ButtonLink></div>
        <ul className="border-t border-line">
          {pages.map((p) => <li key={p.slug} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4"><span><Link className="link font-medium" href={`/admin/contenido/paginas/${p.slug}`}>{p.title}</Link><span className="num block text-sm text-soft">/{p.slug}, {date(p.updatedAt)}</span></span><Tag strong={p.published}>{p.published ? "Publicada" : "Borrador"}</Tag></li>)}
          {missing.map(([slug, p]) => <li key={slug} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4"><span>{p.title}<span className="block text-sm text-soft">Hay un texto inicial para adaptar.</span></span><ButtonLink small kind="secondary" href={`/admin/contenido/paginas/${slug}`} aria-label={`Preparar ${p.title}`}>Preparar</ButtonLink></li>)}
        </ul></section>
      <section><h2 className="mb-5 text-2xl">Inicio</h2><HomeForm site={s} /></section>
      <section><h2 className="mb-1 text-2xl">Contacto y redes</h2><p className="mb-5 text-soft">Solo se muestra lo que completes.</p><ContactForm site={s} /></section>
    </div>
  );
}
