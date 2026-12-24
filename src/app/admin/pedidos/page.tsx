import Form from "next/form";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { dateTime, plural } from "@/modules/format";
import { toReview, withRefund } from "@/modules/sales/queries";
import { expireOrders } from "@/modules/sales/service";
import { OrderStatus, sum } from "@/ui/sales/status";
import { buttonClass, ButtonLink, Empty, inputClass, Pager, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Pedidos" };
const SIZE = 25;
const views: Record<string, [string, Prisma.OrderWhereInput]> = { revisar: ["Por revisar", toReview], reembolsos: ["Reembolsos", withRefund], pendientes: ["Sin pagar", { status: "PENDING" }], pagados: ["Pagados", { status: "PAID" }], todos: ["Todos", {}] };

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/pedidos");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 80) : "";
  const view = q ? "todos" : typeof raw.ver === "string" && Object.hasOwn(views, raw.ver) ? raw.ver : "revisar";
  await expireOrders(db);
  const contains = { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const where: Prisma.OrderWhereInput = q ? { OR: [{ number: contains }, { user: { email: contains } }, { user: { name: contains } }, { payments: { some: { reference: contains } } }] } : views[view]![1];
  const total = await db.order.count({ where });
  const pages = Math.max(1, Math.ceil(total / SIZE)), page = Math.min(pages, Math.max(1, Math.trunc(Number(raw.pagina)) || 1));
  // Lo que espera respuesta se atiende por orden de llegada.
  const orders = await db.order.findMany({ where, orderBy: { createdAt: view === "revisar" || view === "reembolsos" ? "asc" : "desc" }, skip: (page - 1) * SIZE, take: SIZE, include: { user: { select: { name: true, email: true } }, items: { select: { title: true, refunds: { where: { status: "REQUESTED" }, select: { id: true } } } }, payments: { where: { status: "IN_REVIEW" }, select: { id: true } } } });
  return (
    <>
      <PageTitle title="Pedidos" />
      <Form action="/admin/pedidos" role="search" className="mb-6 flex max-w-xl gap-2"><label htmlFor="q" className="sr-only">Buscar pedidos</label><input key={q} id="q" name="q" type="search" defaultValue={q} placeholder="Número, persona u operación" className={inputClass} /><button className={buttonClass("secondary")}>Buscar</button></Form>
      <nav aria-label="Filtro" className="mb-7 flex flex-wrap gap-2">{Object.entries(views).map(([k, [label]]) => <ButtonLink key={k} small kind={!q && k === view ? "primary" : "secondary"} aria-current={!q && k === view ? "page" : undefined} href={`/admin/pedidos?ver=${k}`}>{label}</ButtonLink>)}</nav>
      {orders.length ? <><p role="status" className="num mb-3 text-soft">{plural(total, "pedido", "pedidos")}</p>
        <ul className="border-t border-line">{orders.map((o) => (
          <li key={o.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-b border-line py-4"><div className="min-w-0"><h2 className="num flex flex-wrap items-center gap-2 text-lg"><Link className="link" href={`/admin/pedidos/${o.number}`}>{o.number}</Link><OrderStatus status={o.status} inReview={o.payments.length > 0} />{o.items.some((i) => i.refunds.length) && <Tag strong>Pide reembolso</Tag>}</h2><p className="break-words">{o.user.name}, {o.user.email}</p><p className="num text-sm text-soft">{o.items.map((i) => i.title).join(", ")}. {dateTime(o.createdAt)}</p></div><p className="num text-lg font-bold">{sum(o.total, o.currency)}</p></li>
        ))}</ul><Pager page={page} pages={pages} url={(p) => `/admin/pedidos?${new URLSearchParams({ ...(q ? { q } : { ver: view }), pagina: String(p) })}`} /></>
        : <Empty title={view === "revisar" ? "No hay comprobantes por revisar" : "No hay pedidos aquí"}>{q ? "Prueba con otra parte del número, el nombre o el correo." : view === "revisar" ? "Cuando alguien envíe uno recibirás un aviso." : "Elige otro filtro o busca por número."}</Empty>}
    </>
  );
}
