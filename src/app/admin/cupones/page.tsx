import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date, money, plural } from "@/modules/format";
import { CouponForm, ToggleCoupon } from "@/ui/sales/admin";
import { Empty, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Cupones" };

export default async function Coupons() {
  await requireAdmin("/admin/cupones");
  const [coupons, courses] = await Promise.all([
    db.coupon.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }], take: 200, include: { _count: { select: { redemptions: { where: { order: { status: { in: ["PENDING", "PAID", "REFUNDED"] } } } } } } } }),
    db.course.findMany({ where: { status: "PUBLISHED", price: { gt: 0 } }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  const now = new Date();
  return (
    <div className="space-y-12">
      <section><PageTitle title="Cupones">Un pedido sin pagar reserva el uso; si vence o se cancela, se libera.</PageTitle>
        {coupons.length ? <ul className="border-t border-line">{coupons.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4"><div><h2 className="num flex flex-wrap items-center gap-2 text-lg">{c.code}{!c.active ? <Tag>Pausado</Tag> : c.endsAt && c.endsAt < now ? <Tag>Vencido</Tag> : c.startsAt && c.startsAt > now ? <Tag>Programado</Tag> : <Tag strong>Activo</Tag>}</h2>
          <p className="num text-soft">{c.type === "PERCENT" ? `${c.value} %` : money(c.value, "BOB")} de descuento en {c.courseIds.length ? plural(c.courseIds.length, "curso", "cursos") : "todos los cursos"}{c.forPlans && " y suscripciones"}. {c._count.redemptions}{c.maxUses !== null && ` de ${c.maxUses}`} {c._count.redemptions === 1 && c.maxUses === null ? "uso" : "usos"}{c.endsAt && `, hasta el ${date(c.endsAt)}`}.</p></div><ToggleCoupon id={c.id} active={c.active} /></li>)}</ul> : <Empty title="No hay cupones">Crea el primero con el formulario.</Empty>}</section>
      <section><h2 className="mb-5 text-2xl">Cupón nuevo</h2><CouponForm courses={courses} /></section>
    </div>
  );
}
