import Link from "next/link";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { balances, readAccount } from "@/modules/earnings/queries";
import { date, dateTime, money } from "@/modules/format";
import { RejectPayout, ResolvePayout, StartPayout } from "@/ui/earnings/forms";
import { payoutNames, signed } from "@/ui/earnings/views";
import { Empty, Notice, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Retiros" };

export default async function Payouts() {
  await requireAdmin("/admin/retiros");
  const [open, closed, owed] = await Promise.all([
    db.payout.findMany({ where: { status: "REQUESTED" }, orderBy: { createdAt: "asc" }, include: { user: { select: { id: true, name: true, email: true, payoutAccount: { select: { updatedAt: true } } } } } }),
    db.payout.findMany({ where: { status: { not: "REQUESTED" } }, orderBy: { processedAt: "desc" }, take: 30, include: { user: { select: { id: true, name: true } } } }), balances(),
  ]);
  return (
    <div className="space-y-14">
      <section><PageTitle title="Retiros">Empieza el pago, transfiere desde tu banco y márcalo como pagado.</PageTitle>
        {open.length ? <ul className="border-t border-line">{open.map((p) => {
          const to = readAccount(p.details), changed = p.user.payoutAccount!.updatedAt;
          const recent = p.createdAt.getTime() - changed.getTime() < 3 * 86_400_000;
          return <li key={p.id} className="grid gap-6 border-b border-line py-7 xl:grid-cols-2"><div><h2 className="num text-2xl">{money(p.amount, p.currency)}</h2><p className="num text-soft"><Link className="link" href={`/admin/retiros/${p.userId}`}>{p.user.name}</Link>, {dateTime(p.createdAt)}</p>
            {!p.startedAt ? null : to ? <dl className="num mt-4 border-t border-line">{[["Banco", to.bank], ["Cuenta", to.number], ["Titular", to.holder], ["CI o NIT", to.taxId]].map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr] border-b border-line py-2"><dt className="text-soft">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl> : <p role="alert" className="mt-4 text-danger">No se puede leer la cuenta. Recházalo para que la escriba de nuevo.</p>}
            {recent && <div className="mt-4"><Notice ok={false}>Guardó esta cuenta el {date(changed)}, poco antes o después de pedirlo. Confirma con la persona antes de pagar.</Notice></div>}</div>
            {!p.startedAt ? <div className="space-y-5"><p>Al empezar verás la cuenta y la persona ya no podrá cancelar.</p><StartPayout id={p.id} /><RejectPayout id={p.id} /></div> : <ResolvePayout id={p.id} amount={money(p.amount, p.currency)} name={p.user.name} />}</li>;
        })}</ul> : <Empty title="No hay retiros por pagar">Cuando un instructor pida uno recibirás un aviso.</Empty>}</section>
      <section><h2 className="mb-1 text-2xl">Saldos</h2><p className="num mb-4 text-soft">En total se deben {signed(owed.reduce((s, o) => s + Math.max(0, o.total), 0))}.</p>
        {owed.length > 0 && <div className="overflow-x-auto"><table className="num w-full min-w-[34rem] text-left"><thead className="border-b-2 border-ink text-soft"><tr><th scope="col" className="py-2 font-medium">Persona</th>{["Pendiente", "Disponible", "En retiro", "Total"].map((h) => <th key={h} scope="col" className="py-2 pl-5 text-right font-medium">{h}</th>)}</tr></thead>
          <tbody>{owed.map((o) => <tr key={o.id} className="border-b border-line"><th scope="row" className="py-3 font-medium"><Link className="link" href={`/admin/retiros/${o.id}`}>{o.name}</Link></th>{[o.pending, o.available, o.total - o.pending - o.available, o.total].map((v, i) => <td key={i} className={`whitespace-nowrap pl-5 text-right ${i === 3 ? "font-semibold" : ""}`}>{signed(v)}</td>)}</tr>)}</tbody></table></div>}</section>
      {closed.length > 0 && <section><h2 className="mb-3 text-2xl">Resueltos</h2><ul className="border-t border-line">{closed.map((p) => <li key={p.id} className="num flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5"><span><Link className="link" href={`/admin/retiros/${p.userId}`}>{p.user.name}</Link>, {money(p.amount, p.currency)}<span className="block text-sm text-soft">{dateTime(p.processedAt!)}{p.comments && `, ${p.comments}`}</span></span><Tag strong={p.status === "PAID"}>{payoutNames[p.status]}</Tag></li>)}</ul></section>}
    </div>
  );
}
