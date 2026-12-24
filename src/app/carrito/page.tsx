import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { money } from "@/modules/format";
import { myCart, plansOnSale } from "@/modules/sales/queries";
import { RemoveItem } from "@/ui/sales/buttons";
import { Totals } from "@/ui/sales/status";
import { ButtonLink, Empty, PageTitle } from "@/ui/kit";

export const metadata: Metadata = { title: "Carrito", robots: { index: false } };

export default async function Cart() {
  const user = await requireUser("/carrito");
  const [items, plans] = await Promise.all([myCart(user.id), plansOnSale()]);
  const ready = items.filter((i) => i.course.status === "PUBLISHED" && i.course.price > 0);
  const total = ready.reduce((s, i) => s + i.course.price, 0);
  return (
    <div className="wrap max-w-5xl py-10 lg:py-14">
      <PageTitle title="Carrito" />
      {items.length ? (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <ul className="border-t border-line">{items.map(({ course: c }) => (
            <li key={c.id} className="flex items-start justify-between gap-6 border-b border-line py-5"><div className="min-w-0"><h2 className="text-xl"><Link className="hover:text-action" href={`/cursos/${c.slug}`}>{c.title}</Link></h2><p className="text-soft">{c.instructors.map((i) => i.user.name).join(" y ")}</p><div className="mt-2"><RemoveItem course={c.id} title={c.title} /></div></div>
              <p className="num shrink-0 text-lg font-bold">{c.status === "PUBLISHED" ? money(c.price, c.currency) : "No disponible"}</p></li>
          ))}</ul>
          <aside aria-label="Resumen"><Totals subtotal={total} discount={0} total={total} currency="BOB" />
            {ready.length === items.length ? <ButtonLink className="mt-4 w-full" href="/pagar">Continuar</ButtonLink> : <p className="mt-4 text-danger">Quita los cursos que ya no están a la venta para continuar.</p>}
            <p className="mt-4 text-sm text-soft">El acceso a un curso comprado es permanente.{plans.length > 0 && <> También puedes ver todos con <Link className="link" href="/planes">una suscripción</Link>.</>}</p></aside>
        </div>
      ) : <Empty title="Tu carrito está vacío" action={<ButtonLink href="/cursos">Ver cursos</ButtonLink>}>Agrega un curso desde su página.</Empty>}
    </div>
  );
}
