import Form from "next/form";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date, plural } from "@/modules/format";
import { updateUser } from "@/modules/users/actions";
import { ActionButton } from "@/ui/action-form";
import { buttonClass, Empty, inputClass, Pager, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Usuarios" };
const SIZE = 20;

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireAdmin("/admin/usuarios");
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 80) : "";
  const literal = q.replace(/[\\%_]/g, "\\$&");
  const where: Prisma.UserWhereInput = q ? { OR: [{ name: { contains: literal, mode: "insensitive" } }, { email: { contains: literal, mode: "insensitive" } }] } : {};
  const total = await db.user.count({ where });
  const pages = Math.max(1, Math.ceil(total / SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(raw.pagina)) || 1));
  const users = await db.user.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * SIZE, take: SIZE, include: { instructor: { select: { status: true } }, _count: { select: { sessions: true } } } });
  const url = (p: number) => `/admin/usuarios?${new URLSearchParams({ ...(q && { q }), pagina: String(p) })}`;
  return (
    <>
      <PageTitle title="Usuarios" />
      <Form action="/admin/usuarios" role="search" className="mb-6 flex max-w-xl gap-2"><label className="sr-only" htmlFor="q">Buscar por nombre o correo</label><input key={q} id="q" name="q" type="search" defaultValue={q} placeholder="Nombre o correo" className={inputClass} /><button className={buttonClass("secondary")}>Buscar</button></Form>
      {users.length ? (
        <>
          <p role="status" className="num mb-3 text-soft">{plural(total, "cuenta", "cuentas")}</p>
          <ul className="border-t border-line">{users.map((u) => {
            const admins = u.role === "ADMIN", active = u.status === "ACTIVE";
            return (
              <li key={u.id} className="grid gap-4 border-b border-line py-5 xl:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-2 text-lg"><Link className="link" href={`/admin/usuarios/${u.id}`}>{u.name}</Link>{admins && <Tag strong>Administrador</Tag>}{u.instructor?.status === "ACTIVE" && <Tag>Instructor</Tag>}{u.deletedAt ? <Tag>Eliminada</Tag> : !active && <Tag>Suspendida</Tag>}{!u.deletedAt && !u.emailVerified && <Tag>Correo sin confirmar</Tag>}</h2>
                  <p className="break-words text-soft">{u.email}</p>
                  <p className="num text-sm text-soft">Desde {date(u.createdAt)}, {plural(u._count.sessions, "sesión", "sesiones")}</p>
                </div>
                {u.deletedAt ? null : u.id === admin.id ? <p className="text-soft">Eres tú</p> : (
                  <div className="flex flex-wrap items-start gap-2">
                    {active && u._count.sessions > 0 && <ActionButton action={updateUser} fields={{ id: u.id, change: "revoke-sessions" }} label="Cerrar sesiones" confirm={`¿Cerrar todas las sesiones de ${u.name}? Tendrá que ingresar de nuevo.`} />}
                    {admins ? <ActionButton action={updateUser} fields={{ id: u.id, change: "remove-admin" }} label="Quitar administrador" confirm={`¿Quitar el acceso de administrador a ${u.name}?`} />
                      : active && u.emailVerified && <ActionButton action={updateUser} fields={{ id: u.id, change: "make-admin" }} label="Hacer administrador" confirm={`¿Dar a ${u.name} control total del sitio?`} />}
                    {active ? <ActionButton kind="danger" action={updateUser} fields={{ id: u.id, change: "suspend" }} label="Suspender" confirm={`¿Suspender a ${u.name}? No podrá ingresar y se cerrarán sus sesiones.`} />
                      : <ActionButton action={updateUser} fields={{ id: u.id, change: "reactivate" }} label="Reactivar" />}
                  </div>
                )}
              </li>
            );
          })}</ul>
          <Pager page={page} pages={pages} url={url} />
        </>
      ) : <Empty title="No hay cuentas que coincidan">Prueba con otra parte del nombre o del correo.</Empty>}
    </>
  );
}
