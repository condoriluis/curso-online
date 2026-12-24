import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date, dateTime } from "@/modules/format";
import { findOrder, sameReceipt } from "@/modules/sales/queries";
import { watchedPct } from "@/modules/sales/service";
import { DecideRefund, DirectRefund, ReviewPayment } from "@/ui/sales/admin";
import { OrderStatus, paymentNames, sum, Totals } from "@/ui/sales/status";
import { Notice, Tag } from "@/ui/kit";

export const metadata = { title: "Detalle del pedido" };

export default async function OrderDetail({ params }: { params: Promise<{ numero: string }> }) {
  const { numero } = await params;
  await requireAdmin(`/admin/pedidos/${numero}`);
  const o = await findOrder(numero);
  if (!o) notFound();
  const review = o.payments.find((p) => p.status === "IN_REVIEW"), past = o.payments.filter((p) => p !== review);
  const [repeated, watched, people] = await Promise.all([
    review ? sameReceipt(review) : [],
    Promise.all(o.items.map((i) => (i.courseId ? watchedPct(db, o.userId, i.courseId) : null))),
    db.user.findMany({ where: { id: { in: o.payments.flatMap((p) => p.reviewedBy ?? []) } }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="space-y-12">
      <div><Link className="link text-soft" href="/admin/pedidos">Pedidos</Link><h1 className="num mt-2 flex flex-wrap items-center gap-3 text-3xl sm:text-4xl">{o.number}<span className="font-sans text-base font-normal tracking-normal"><OrderStatus status={o.status} inReview={Boolean(review)} /></span></h1>
        <p className="mt-2"><Link className="link" href={`/admin/usuarios/${o.userId}`}>{o.user.name}</Link>, {o.user.email}</p>
        <p className="num text-sm text-soft">Creado el {dateTime(o.createdAt)}{o.paidAt ? `, pagado el ${dateTime(o.paidAt)}` : `, vence el ${dateTime(o.expiresAt)}`}</p>
        {(o.billingName || o.billingTaxId) && <p className="num text-sm text-soft">Factura: {[o.billingName, o.billingTaxId].filter(Boolean).join(", ")}</p>}</div>
      {review && <section aria-labelledby="comprobante"><h2 id="comprobante" className="text-2xl">Comprobante por {sum(review.amount, o.currency)}</h2>
        <p className="num mt-1 text-soft">Enviado el {dateTime(review.createdAt)}. {review.reference ? `Operación ${review.reference}.` : "Sin número de operación."}</p>
        {repeated.length > 0 && <div className="mt-4"><Notice ok={false}>El mismo archivo o número de operación aparece en: {repeated.join(", ")}.</Notice></div>}
        <div className="mt-5 grid gap-8 xl:grid-cols-2">{review.receipt && (review.receipt.mime === "application/pdf" ? <a className="link" href={`/api/comprobantes/${review.receipt.id}`}>Descargar comprobante en PDF</a>
          : <a href={`/api/comprobantes/${review.receipt.id}`} target="_blank" rel="noopener">
            {/* eslint-disable-next-line @next/next/no-img-element -- archivo privado */}
            <img src={`/api/comprobantes/${review.receipt.id}`} alt="Comprobante enviado. Se abre en tamaño completo." className="max-h-[34rem] rounded-md border border-line" /></a>)}
          <ReviewPayment payment={review.id} total={sum(review.amount, o.currency)} /></div></section>}
      <section><h2 className="mb-3 text-2xl">Contenido</h2>
        <ul className="border-t border-line">{o.items.map((i, n) => {
          const asked = i.refunds.find((r) => r.status === "REQUESTED"), closed = i.refunds.filter((r) => r.status !== "REQUESTED");
          return <li key={i.id} className="border-b border-line py-5"><div className="num flex flex-wrap justify-between gap-3"><span className="font-semibold">{i.title} {i.refundedAt && <Tag>Reembolsado</Tag>}</span><span>{sum(i.price - i.discount, o.currency)}</span></div>
            <p className="num text-sm text-soft">Comisión {i.commissionPct} %{watched[n] !== null && `, avance ${watched[n]} %`}{i.period && `, del ${date(i.period.start)} al ${date(i.period.end)}`}</p>
            {closed.map((r) => <p key={r.id} className="mt-1 text-sm text-soft">{r.status === "DONE" ? "Devuelto" : "Solicitud rechazada"} el {date(r.processedAt!)}: {r.comments}</p>)}
            {asked ? <div className="mt-5"><h3 className="text-lg">Pide el reembolso</h3><p className="mb-4 mt-1 whitespace-pre-line">{asked.reason}</p><DecideRefund refund={asked.id} amount={sum(asked.amount, o.currency)} /></div> : o.status === "PAID" && !i.refundedAt && i.price > i.discount && <div className="mt-2"><DirectRefund item={i.id} /></div>}</li>;
        })}</ul><div className="mt-3 max-w-sm"><Totals subtotal={o.subtotal} discount={o.discount} total={o.total} currency={o.currency} coupon={o.couponCode} /></div></section>
      {past.length > 0 && <section><h2 className="mb-3 text-2xl">Pagos anteriores</h2><ul className="border-t border-line">{past.map((p) => <li key={p.id} className="num border-b border-line py-3"><p>{paymentNames[p.status]}, {sum(p.amount, o.currency)}{p.reference && `, operación ${p.reference}`} {p.receipt && <a className="link" href={`/api/comprobantes/${p.receipt.id}`} target="_blank" rel="noopener">Ver comprobante</a>}</p><p className="text-sm text-soft">{p.reviewedAt && dateTime(p.reviewedAt)}, {people.find((u) => u.id === p.reviewedBy)?.name ?? p.provider}{p.comments && `: ${p.comments}`}</p></li>)}</ul></section>}
    </div>
  );
}
