import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { dateTime } from "@/modules/format";
import { Empty, PageTitle, Tag } from "@/ui/kit";
import { MarkRead } from "@/ui/learn/buttons";

export const metadata: Metadata = { title: "Avisos", robots: { index: false } };

export default async function Notices() {
  const user = await requireUser("/avisos");
  const rows = await db.notification.findMany({ where: { userId: user.id }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 50 });
  // Tras marcarlos, la página se vuelve a pintar: lo leído hace un momento sigue contando como nuevo.
  const fresh = new Date(new Date().getTime() - 60_000);
  return (
    <div className="wrap max-w-4xl py-10 lg:py-14">
      <PageTitle title="Avisos" />
      {rows.some((r) => !r.readAt) && <MarkRead />}
      {rows.length ? <ul className="border-t border-line">{rows.map((r) => (
        <li key={r.id} className="border-b border-line py-4"><p><Link className="link font-semibold" href={r.href}>{r.title}</Link> {(!r.readAt || r.readAt > fresh) && <Tag strong>Nuevo</Tag>}</p>{r.body && <p className="mt-1 line-clamp-2 break-words text-soft">{r.body}</p>}<p className="num mt-1 text-sm text-soft">{dateTime(r.createdAt)}</p></li>
      ))}</ul> : <Empty title="No tienes avisos">Aquí verás las respuestas a tus preguntas, tus certificados y las novedades de tus cursos.</Empty>}
    </div>
  );
}
