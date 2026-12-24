import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { date } from "@/modules/format";
import { myOrders } from "@/modules/sales/queries";
import { OrderStatus, sum } from "@/ui/sales/status";
import { ButtonLink, Empty, PageTitle } from "@/ui/kit";

export const metadata: Metadata = { title: "Mis pedidos", robots: { index: false } };

export default async function Orders() {
  const user = await requireUser("/pedidos");
  const orders = await myOrders(user.id);
  return (
    <div className="wrap max-w-4xl py-10 lg:py-14">
      <PageTitle title="Mis pedidos" />
      {orders.length ? <ul className="border-t border-line">{orders.map((o) => (
        <li key={o.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b border-line py-5"><div className="min-w-0"><h2 className="flex flex-wrap items-center gap-2 text-lg"><Link className="link" href={`/pedidos/${o.number}`}>{o.number}</Link><OrderStatus status={o.status} inReview={o.payments[0]?.status === "IN_REVIEW"} /></h2><p className="mt-1">{o.items.map((i) => i.title).join(", ")}</p><p className="num text-sm text-soft">{date(o.createdAt)}</p></div><p className="num text-lg font-bold">{sum(o.total, o.currency)}</p></li>
      ))}</ul> : <Empty title="Todavía no tienes pedidos" action={<ButtonLink href="/cursos">Ver cursos</ButtonLink>}>Aquí quedarán tus compras, su estado y sus comprobantes.</Empty>}
    </div>
  );
}
