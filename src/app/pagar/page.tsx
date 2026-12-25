import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { RuleError } from "@/modules/authoring/service";
import { db } from "@/modules/db";
import { plural } from "@/modules/format";
import { settings } from "@/modules/sales/queries";
import { quote } from "@/modules/sales/service";
import { canSell, CURRENCY } from "@/modules/sales/settings";
import { publicPages } from "@/modules/site/queries";
import { Checkout } from "@/ui/sales/buttons";
import { sum } from "@/ui/sales/status";
import { ButtonLink, Empty, PageTitle } from "@/ui/kit";

export const metadata: Metadata = { title: "Confirmar pedido", robots: { index: false } };

export default async function Pay({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const raw = (await searchParams).plan;
  const planId = typeof raw === "string" && raw ? raw : null;
  const user = await requireUser(planId ? `/pagar?plan=${encodeURIComponent(planId)}` : "/pagar");
  const s = await settings();
  const q = await quote(db, user, { planId, code: "" }).catch((e) => { if (e instanceof RuleError) return e.message; throw e; });
  const problem = typeof q === "string" ? q : canSell(s) ? null : "Las compras abren pronto. Estamos preparando los medios de pago.";
  if (typeof q === "string" || problem) return <div className="wrap max-w-3xl py-14"><PageTitle title="Confirma tu pedido" /><Empty title="Este pedido no puede continuar" action={<div className="flex flex-wrap gap-3"><ButtonLink href="/pedidos">Mis pedidos</ButtonLink><ButtonLink kind="secondary" href={planId ? "/planes" : "/carrito"}>Volver</ButtonLink></div>}>{problem}</Empty></div>;
  const policy = s.refundDays ? `Puedes pedirlo durante ${plural(s.refundDays, "día", "días")} desde el pago${planId ? "." : `, si avanzaste menos del ${s.refundMaxPct} % del curso y no recibiste su certificado.`} ${planId ? "Los certificados obtenidos en ese período dejan de valer. " : ""}La devolución se hace a tu cuenta bancaria.` : "Esta compra no admite devoluciones, salvo lo que exija la ley.";
  return (
    <div className="wrap max-w-5xl py-10 lg:py-14">
      <PageTitle title="Confirma tu pedido">Al continuar verás el QR y los datos para pagar.</PageTitle>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Checkout plan={planId} initial={{ subtotal: q.subtotal, discount: q.discount, total: q.total }} currency={CURRENCY} policy={policy} />
        <aside aria-label="Contenido del pedido" className="max-lg:order-first"><h2 className="mb-3 text-xl">Tu pedido</h2>
          <ul className="border-t border-line">{q.lines.map((l) => <li key={l.title} className="num flex justify-between gap-4 border-b border-line py-3"><span>{l.title}{l.months && <span className="block text-sm text-soft">Acceso por {plural(l.months, "mes", "meses")}</span>}</span><span className="shrink-0">{sum(l.price, CURRENCY)}</span></li>)}</ul>
          <Link className="link mt-3 inline-block text-sm text-soft" href={planId ? "/planes" : "/carrito"}>{planId ? "Elegir otro plan" : "Cambiar carrito"}</Link>{(await publicPages()).filter((p) => p.slug === "reembolsos").map((p) => <Link key={p.slug} className="link mt-2 block text-sm text-soft" href="/reembolsos">Leer la política de reembolso</Link>)}</aside>
      </div>
    </div>
  );
}
