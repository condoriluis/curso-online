import Link from "next/link";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date, money, plural } from "@/modules/format";
import { settings } from "@/modules/sales/queries";
import { subscriptionState } from "@/modules/sales/rules";
import { PlanForm } from "@/ui/sales/admin";
import { period } from "@/ui/sales/status";
import { Empty, Pager, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Suscripciones" };
const names = { ACTIVE: "Activa", CANCELLED: "Cancelada", GRACE: "En gracia", ENDED: "Terminada" };

export default async function Subscriptions({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await requireAdmin("/admin/suscripciones");
  const total = await db.subscription.count(), pages = Math.max(1, Math.ceil(total / 25)), page = Math.min(pages, Math.max(1, Math.trunc(Number((await searchParams).pagina)) || 1));
  const [plans, { graceDays }, subs] = await Promise.all([db.plan.findMany({ orderBy: [{ active: "desc" }, { months: "asc" }] }), settings(), db.subscription.findMany({ orderBy: { currentPeriodEnd: "desc" }, skip: (page - 1) * 25, take: 25, include: { user: { select: { id: true, name: true } }, plan: { select: { name: true } } } })]);
  return (
    <div className="space-y-14">
      <section><PageTitle title="Suscripciones">Un cambio de precio vale para los pagos nuevos.</PageTitle>
        <ul className="border-t border-line">{plans.map((p) => <li key={p.id} className="border-b border-line"><details className="group"><summary className="flex flex-wrap items-center justify-between gap-3 py-4"><span className="flex items-center gap-2 text-lg font-semibold">{p.name}{!p.active && <Tag>Pausado</Tag>}</span><span className="num">{money(p.price, p.currency)} {period(p.months)}</span></summary><div className="pb-7 pt-2"><PlanForm key={p.active ? "a" : "p"} plan={{ id: p.id, name: p.name, description: p.description, months: p.months, price: String(p.price / 100).replace(".", ","), active: p.active }} /></div></details></li>)}
          <li className="border-b border-line"><details open={!plans.length}><summary className="link py-4 font-semibold">Agregar un plan</summary><div className="pb-7 pt-2"><PlanForm plan={null} /></div></details></li></ul></section>
      <section><h2 className="mb-3 text-2xl">Personas suscritas</h2>
        {subs.length ? <><p className="num mb-3 text-soft">{plural(total, "suscripción", "suscripciones")}</p><ul className="border-t border-line">{subs.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5"><span><Link className="link font-medium" href={`/admin/usuarios/${s.user.id}`}>{s.user.name}</Link> <span className="text-soft">{s.plan.name}</span></span><span className="num flex items-center gap-3 text-sm text-soft">Hasta el {date(s.currentPeriodEnd)}<Tag strong={subscriptionState(s, graceDays) === "ACTIVE"}>{names[subscriptionState(s, graceDays)!]}</Tag></span></li>)}</ul><Pager page={page} pages={pages} url={(p) => `/admin/suscripciones?pagina=${p}`} /></> : <Empty title="Nadie se ha suscrito todavía">Las suscripciones aparecen aquí cuando apruebas su primer pago.</Empty>}</section>
    </div>
  );
}
