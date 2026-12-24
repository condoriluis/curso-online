import Link from "next/link";
import { requireInstructor } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { byCourse, findAccount, movements, myPayouts } from "@/modules/earnings/queries";
import { balanceOf } from "@/modules/earnings/service";
import { dateTime, money } from "@/modules/format";
import { monthStart, settings } from "@/modules/sales/queries";
import { AccountForm, CancelPayout, PayoutForm } from "@/ui/earnings/forms";
import { Balance, Movements, payoutNames, signed } from "@/ui/earnings/views";
import { buttonClass, Empty, Pager, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Ganancias" };

export default async function Earnings({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const user = await requireInstructor();
  const now = new Date();
  const [b, s, account, payouts, list, courses, profile] = await Promise.all([balanceOf(db, user.id, now), settings(), findAccount(user.id), myPayouts(user.id), movements(user.id, Number((await searchParams).pagina)), byCourse(user.id, monthStart()), db.instructorProfile.findUniqueOrThrow({ where: { userId: user.id }, select: { commissionPct: true } })]);
  const min = s.payoutMin * 100, open = payouts.some((p) => p.status === "REQUESTED"), commission = profile.commissionPct ?? s.commissionPct;
  return (
    <div className="space-y-14">
      <section><PageTitle title="Ganancias">Recibes el {100 - commission} % de cada venta de los cursos de los que eres titular, repartido con quienes enseñan contigo. El dinero queda disponible {s.refundDays} días después del pago, cuando termina el plazo de reembolso.</PageTitle>
        <Balance b={b} />
        <div className="mt-7">{open ? <p>Tienes un retiro en proceso. Te avisaremos por correo cuando esté pagado.</p>
          : b.available < min ? <p className="text-soft">Podrás pedir un retiro cuando tengas {money(min, "BOB")} disponibles.</p>
          : !account?.details ? <p>Guarda tu cuenta bancaria, más abajo, para pedir un retiro.</p>
          : <PayoutForm key={b.available} available={(b.available / 100).toFixed(2).replace(".", ",").replace(",00", "")} />}</div>
      </section>
      {courses.length > 0 && <section><h2 className="mb-3 text-2xl">Este mes, por curso</h2><ul className="border-t border-line">{courses.map((c) => <li key={c.title} className="num flex justify-between gap-4 border-b border-line py-3.5"><span>{c.title}{c.sales > 0 && <span className="block text-sm text-soft">{c.sales === 1 ? "1 venta" : `${c.sales} ventas`}</span>}</span><span className="shrink-0 font-semibold">{signed(c.amount)}</span></li>)}</ul></section>}
      {payouts.length > 0 && <section><h2 className="mb-3 text-2xl">Retiros</h2><ul className="border-t border-line">{payouts.map((p) => (
        <li key={p.id} className="num flex flex-wrap items-center justify-between gap-3 border-b border-line py-4"><div><p className="flex items-center gap-3 font-semibold">{money(p.amount, p.currency)}<Tag strong={p.status === "PAID"}>{payoutNames[p.status]}</Tag></p><p className="text-sm text-soft">Pedido el {dateTime(p.createdAt)}{p.processedAt && `, resuelto el ${dateTime(p.processedAt)}`}</p>{p.comments && <p className="text-sm">{p.status === "PAID" ? "Referencia: " : ""}{p.comments}</p>}</div>{p.status === "REQUESTED" && (p.startedAt ? <p className="text-soft">Lo estamos transfiriendo</p> : <CancelPayout id={p.id} />)}</li>
      ))}</ul></section>}
      <section><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">Movimientos</h2>{list.total > 0 && <a className={buttonClass("secondary", true)} href="/api/ganancias" download>Descargar CSV</a>}</div>
        {list.total ? <><Movements rows={list.rows} now={now} /><Pager page={list.page} pages={list.pages} url={(p) => `/instructor/ganancias?pagina=${p}`} /></> : <Empty title="Todavía no hay movimientos">Aquí verás cada venta, reembolso y retiro. <Link className="link" href="/instructor">Revisa tus cursos</Link> para que estén a la venta.</Empty>}
        <p className="mt-5 max-w-prose text-sm text-soft">Cada mes, lo que paga una persona suscrita se reparte entre los cursos que estudió, según el tiempo dedicado a cada uno.</p></section>
      <section><h2 className="mb-1 text-2xl">Cuenta para recibir retiros</h2><p className="mb-5 max-w-prose text-soft">Se guarda cifrada. Solo la ve administración al pagarte.</p>
        {account && !account.details && <p role="alert" className="mb-5 text-danger">No pudimos leer la cuenta guardada. Vuelve a escribirla.</p>}
        <AccountForm initial={account?.details ?? null} /></section>
    </div>
  );
}
