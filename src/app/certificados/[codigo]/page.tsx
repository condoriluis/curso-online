import type { Metadata } from "next";
import { cache } from "react";
import { env } from "@/env";
import { currentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date, duration } from "@/modules/format";
import { normalizeCode } from "@/modules/learning/rules";
import { site } from "@/modules/site/queries";
import { CopyLink } from "@/ui/learn/buttons";
import { buttonClass, ButtonLink, Notice } from "@/ui/kit";
import { Weave } from "@/ui/weave";

type Props = { params: Promise<{ codigo: string }> };
const find = cache((code: string) => db.certificate.findUnique({ where: { code } }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await find(normalizeCode((await params).codigo));
  return { title: c ? `Certificado de ${c.studentName}` : "Certificado no encontrado", robots: { index: false } };
}

export default async function CertificatePage({ params }: Props) {
  const code = normalizeCode((await params).codigo);
  const [c, user] = [await find(code), await currentUser()];
  if (!c) return <div className="wrap max-w-3xl py-14"><h1 className="text-4xl">No existe ese certificado</h1><p className="mb-6 mt-3 text-lg text-soft">Ningún certificado tiene el código {code || "indicado"}. Revisa que esté completo.</p><ButtonLink href="/certificados">Probar otro código</ButtonLink></div>;
  const url = `${env().APP_URL}/certificados/${c.code}`;
  return (
    <div className="wrap max-w-5xl py-10 lg:py-14">
      <Notice ok={!c.revokedAt}>{c.revokedAt ? `Este certificado fue revocado el ${date(c.revokedAt)} y ya no es válido.` : `Certificado auténtico, emitido por ${(await site()).name}.`}</Notice>
      <article className="mt-7 grid overflow-hidden rounded-md border border-line bg-panel sm:grid-cols-[4.5rem_1fr]">
        <div aria-hidden className="cover overflow-hidden max-sm:h-8" data-tone="0"><Weave seed={c.code} tone={0} cols={10} rows={26} className="size-full" /></div>
        <div className="p-7 sm:p-12">
          <h1 className="font-sans text-base font-normal tracking-normal text-soft">Certificado de finalización</h1>
          <p className="mt-6 break-words font-display text-[clamp(2.2rem,6vw,3.6rem)] font-bold leading-none tracking-tight">{c.studentName}</p>
          <p className="mt-6 text-soft">completó el curso</p>
          <p className="mt-1 font-display text-2xl font-semibold text-action sm:text-3xl">{c.courseTitle}</p>
          <dl className="num mt-9">{[["Enseñado por", c.instructors], ["Duración", duration(c.durationSec)], ["Fecha", date(c.issuedAt)], ["Código", c.code]].map(([k, v]) => <div key={k} className="grid gap-1 border-t border-line py-2.5 sm:grid-cols-[9rem_1fr]"><dt className="text-soft">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
        </div>
      </article>
      {!c.revokedAt && <div className="mt-7 flex flex-wrap gap-3"><a className={buttonClass()} href={`/certificados/${c.code}/pdf`}>Descargar PDF</a><CopyLink url={url} />{user?.id === c.userId && <ButtonLink kind="secondary" href="/aprender">Volver a mis cursos</ButtonLink>}</div>}
    </div>
  );
}
