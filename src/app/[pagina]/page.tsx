import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { canUseAdmin } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date } from "@/modules/format";
import { site } from "@/modules/site/queries";
import { networks, whatsappUrl } from "@/modules/site/settings";
import { ButtonLink, Notice } from "@/ui/kit";
import { RichText } from "@/ui/rich-text";

type Props = { params: Promise<{ pagina: string }> };
const find = cache(async (slug: string) => {
  const page = await db.page.findUnique({ where: { slug } });
  // Un borrador solo lo ve administración.
  return page && (page.published || canUseAdmin(await currentUser())) ? page : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await find((await params).pagina);
  return page ? { title: page.title, description: page.body.replace(/[#*[\]]/g, "").slice(0, 155), alternates: { canonical: `/${page.slug}` }, robots: { index: page.published } } : { title: "No encontramos esta página" };
}

export default async function ContentPage({ params }: Props) {
  const page = await find((await params).pagina);
  if (!page) notFound();
  const s = await site(), social = Object.entries(networks).filter(([k]) => s[k as keyof typeof networks]);
  return (
    <article className="wrap grid gap-x-16 gap-y-8 py-12 lg:grid-cols-[1fr_2fr] lg:py-20">
      <header><h1 className="text-4xl sm:text-5xl">{page.title}</h1><p className="num mt-3 text-soft">Actualizado el {date(page.updatedAt)}</p></header>
      <div className="max-w-prose text-lg">
        {!page.published && <div className="mb-6 text-base"><Notice ok>Es un borrador: solo lo ve administración.</Notice></div>}
        <RichText text={page.body} />
        {page.slug === "contacto" && (s.email || s.whatsapp || s.address || social.length > 0) && <dl className="mt-9 border-t border-line">
          {s.whatsapp && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4"><dt className="text-soft">WhatsApp</dt><dd><ButtonLink small href={whatsappUrl(s.whatsapp)}>Escribir al +{s.whatsapp}</ButtonLink></dd></div>}
          {s.email && <div className="flex flex-wrap justify-between gap-3 border-b border-line py-4"><dt className="text-soft">Correo</dt><dd><a className="link break-all" href={`mailto:${s.email}`}>{s.email}</a></dd></div>}
          {s.address && <div className="flex flex-wrap justify-between gap-3 border-b border-line py-4"><dt className="text-soft">Dirección</dt><dd>{s.address}</dd></div>}
          {social.length > 0 && <div className="flex flex-wrap justify-between gap-3 border-b border-line py-4"><dt className="text-soft">Redes</dt><dd className="flex flex-wrap gap-4">{social.map(([k, label]) => <a key={k} className="link" href={s[k as keyof typeof networks]} rel="noopener noreferrer">{label}</a>)}</dd></div>}
        </dl>}
      </div>
    </article>
  );
}
