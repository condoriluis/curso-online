import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { movements } from "@/modules/earnings/queries";
import { balanceOf } from "@/modules/earnings/service";
import { settings } from "@/modules/sales/queries";
import { AdjustForm, CommissionForm } from "@/ui/earnings/forms";
import { Balance, Movements } from "@/ui/earnings/views";
import { Pager, PageTitle } from "@/ui/kit";

export const metadata = { title: "Saldo de instructor" };

export default async function Statement({ params, searchParams }: { params: Promise<{ usuario: string }>; searchParams: Promise<{ pagina?: string }> }) {
  const { usuario } = await params;
  await requireAdmin(`/admin/retiros/${usuario}`);
  const user = await db.user.findUnique({ where: { id: usuario }, select: { id: true, name: true, email: true, instructor: { select: { commissionPct: true } } } });
  if (!user) notFound();
  const now = new Date();
  const [b, s, list] = await Promise.all([balanceOf(db, user.id, now), settings(), movements(user.id, Number((await searchParams).pagina))]);
  return (
    <div className="space-y-14">
      <section><Link className="link text-soft" href="/admin/retiros">Retiros</Link><div className="mt-2"><PageTitle title={user.name}>{user.email}</PageTitle></div><Balance b={b} /></section>
      {user.instructor && <section><h2 className="mb-4 text-2xl">Comisión</h2><CommissionForm user={user.id} initial={user.instructor.commissionPct} general={s.commissionPct} /></section>}
      <section><h2 className="mb-3 text-2xl">Movimientos</h2>{list.total ? <><Movements rows={list.rows} now={now} /><Pager page={list.page} pages={list.pages} url={(p) => `/admin/retiros/${user.id}?pagina=${p}`} /></> : <p className="text-soft">Todavía no tiene movimientos.</p>}</section>
      <section><h2 className="mb-4 text-2xl">Ajustar saldo</h2><AdjustForm user={user.id} /></section>
    </div>
  );
}
