import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date, dateTime } from "@/modules/format";
import { findOrder, settings } from "@/modules/sales/queries";
import { refundBlock } from "@/modules/sales/service";
import { CancelOrder, ReceiptForm, RefundRequest } from "@/ui/sales/buttons";
import { OrderStatus, sum, Totals } from "@/ui/sales/status";
import { ButtonLink, Notice, Tag } from "@/ui/kit";

export const metadata: Metadata = { title: "Pedido", robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ numero: string }> }) {
  const { numero } = await params;
  const user = await requireUser(`/pedidos/${numero}`);
  const [o, s] = [await findOrder(numero), await settings()];
  // Un pedido ajeno responde igual que uno que no existe.
  if (o?.userId !== user.id) notFound();
  const last = o.payments[0], inReview = last?.status === "IN_REVIEW";
  const payable = (o.status === "PENDING" || o.status === "EXPIRED") && !inReview;
  const blocks = new Map(await Promise.all(o.items.map(async (i) => [i.id, await refundBlock(db, { ...i, order: o }, s)] as const)));
  const account = [["Banco", s.bank], ["Número de cuenta", s.accountNumber], ["Titular", s.accountHolder], ["CI o NIT", s.accountTaxId]].filter(([, v]) => v);
  return (
    <div className="wrap max-w-5xl py-10 lg:py-14">
      <Link className="link text-soft" href="/pedidos">Mis pedidos</Link>
      <h1 className="num mt-2 flex flex-wrap items-center gap-4 text-3xl sm:text-4xl">Pedido {o.number}<span className="font-sans text-base font-normal tracking-normal"><OrderStatus status={o.status} inReview={inReview} /></span></h1>
      <div className="mt-9 grid gap-12 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-10">
          {inReview && <Notice ok>Recibimos tu comprobante el {dateTime(last.createdAt)}. Te avisaremos por correo cuando lo confirmemos.</Notice>}
          {o.status === "PAID" && <div className="flex flex-wrap items-center gap-4 rounded-md bg-tint px-4 py-3"><p>Pago confirmado el {date(o.paidAt!)}. Ya tienes acceso.</p><ButtonLink small href={o.items[0]!.planId ? "/cursos" : "/aprender"}>{o.items[0]!.planId ? "Elegir un curso" : "Empezar a estudiar"}</ButtonLink></div>}
          {o.status === "CANCELLED" && <p>Cancelaste este pedido. Puedes hacer uno nuevo cuando quieras.</p>}
          {o.status === "REFUNDED" && <p>Se devolvió el pago de este pedido.</p>}
          {payable && last?.status === "REJECTED" && <Notice ok={false}>No pudimos confirmar tu pago: {last.comments}</Notice>}
          {payable && (
            <>
              <section><h2 className="text-2xl">1. Paga {sum(o.total, o.currency)}</h2>
                <p className="mt-1 text-soft">{o.status === "PENDING" ? <>Tienes hasta el {dateTime(o.expiresAt)}.</> : "El plazo terminó. Si ya pagaste, envía el comprobante; si no, haz un pedido nuevo."}</p>
                {o.status === "PENDING" && <div className="mt-5 grid items-start gap-7 sm:grid-cols-[auto_minmax(0,1fr)]">
                  {s.qrId && <figure><a href={`/api/comprobantes/${s.qrId}`} download={`qr-${o.number}.webp`} aria-label="Descargar el QR">
                    {/* eslint-disable-next-line @next/next/no-img-element -- archivo privado, sin optimizar para que el QR quede nítido */}
                    <img src={`/api/comprobantes/${s.qrId}`} alt="QR para pagar desde la app de tu banco" className="w-60 max-w-full rounded-md border border-line bg-white p-3" /></a><figcaption className="mt-2 text-sm text-soft">Tócalo para descargarlo.</figcaption></figure>}
                  <div>{s.qrId && <p className="mb-4">Escanéalo desde la app de tu banco y escribe el monto exacto.</p>}
                    {s.bank && s.accountNumber && <dl className="num border-t border-line">{account.map(([k, v]) => <div key={k} className="grid gap-x-4 border-b border-line py-2.5 sm:grid-cols-[9rem_1fr]"><dt className="text-soft">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>}
                    <p className="mt-4">Escribe <strong className="num">{o.number}</strong> como detalle o glosa.</p>{s.instructions && <p className="mt-3 whitespace-pre-line text-soft">{s.instructions}</p>}</div>
                </div>}
              </section>
              <section><h2 className="mb-5 text-2xl">2. Envía el comprobante</h2><ReceiptForm key={o.payments.length} order={o.number} /></section>
            </>
          )}
          {o.payments.some((p) => p.receipt) && <section><h2 className="text-2xl">Comprobantes enviados</h2><ul className="mt-3 border-t border-line">{o.payments.filter((p) => p.receipt).map((p) => <li key={p.id} className="num flex flex-wrap justify-between gap-3 border-b border-line py-3"><a className="link" href={`/api/comprobantes/${p.receipt!.id}`} target="_blank" rel="noopener">{dateTime(p.createdAt)}</a><Tag strong={p.status === "APPROVED"}>{{ IN_REVIEW: "En revisión", APPROVED: "Aprobado", REJECTED: "No confirmado" }[p.status]}</Tag></li>)}</ul></section>}
        </div>
        <aside aria-label="Resumen del pedido">
          <ul className="border-t border-line">{o.items.map((i) => {
            const refund = i.refunds[0];
            return <li key={i.id} className="border-b border-line py-4"><div className="num flex justify-between gap-4"><span className="font-semibold">{i.course ? <Link className="link" href={`/cursos/${i.course.slug}`}>{i.title}</Link> : i.title}</span><span className="shrink-0">{sum(i.price, o.currency)}</span></div>
              {i.period && <p className="num text-sm text-soft">Del {date(i.period.start)} al {date(i.period.end)}</p>}
              {refund ? <p className="mt-1 text-sm text-soft">{refund.status === "REQUESTED" ? "Reembolso solicitado. Te responderemos por correo." : refund.status === "DONE" ? `Reembolsado. Referencia: ${refund.comments}` : `No corresponde el reembolso: ${refund.comments}`}</p>
                : o.status === "PAID" && (blocks.get(i.id) ? <p className="mt-1 text-sm text-soft">Sin reembolso. {blocks.get(i.id)}</p> : <div className="mt-1"><RefundRequest item={i.id} /></div>)}</li>;
          })}</ul>
          <div className="mt-3"><Totals subtotal={o.subtotal} discount={o.discount} total={o.total} currency={o.currency} coupon={o.couponCode} /></div>
          <p className="num mt-3 text-sm text-soft">Creado el {dateTime(o.createdAt)}.{o.billingName && ` Factura a nombre de ${o.billingName}${o.billingTaxId && `, ${o.billingTaxId}`}.`}</p>
          {payable && o.status === "PENDING" && <div className="mt-5"><CancelOrder order={o.number} /></div>}
        </aside>
      </div>
    </div>
  );
}
