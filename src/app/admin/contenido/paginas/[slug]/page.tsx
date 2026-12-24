import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { starters } from "@/modules/site/pages";
import { PageForm } from "@/ui/site/forms";
import { PageTitle } from "@/ui/kit";

export const metadata = { title: "Editar página" };

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireAdmin(`/admin/contenido/paginas/${slug}`);
  const found = await db.page.findUnique({ where: { slug } });
  const starter = Object.hasOwn(starters, slug) ? starters[slug]! : null;
  if (!found && !starter && slug !== "nueva") notFound();
  const page = found ?? { slug: starter ? slug : "", title: starter?.title ?? "", body: starter?.body ?? "", published: false };
  return (
    <>
      <Link className="link text-soft" href="/admin/contenido">Contenido</Link>
      <div className="mt-2"><PageTitle title={found?.title ?? starter?.title ?? "Página nueva"} /></div>
      {found && <p className="-mt-4 mb-7"><Link className="link" href={`/${slug}`}>{found.published ? "Ver página" : "Ver borrador"}</Link></p>}
      <PageForm key={found ? "guardada" : "nueva"} page={page} isNew={!found} />
    </>
  );
}
