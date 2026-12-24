import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { sendMail, type Mail } from "./mail";

export type Notice = { title: string; body?: string; href: string };
type Db = Prisma.TransactionClient | PrismaClient;

export async function addNotice(tx: Db, userIds: string[], notice: Notice) {
  await tx.notification.createMany({ data: userIds.map((userId) => ({ userId, ...notice, body: notice.body?.slice(0, 300) })) });
}
/** Avisa a administración de algo que espera su atención. */
export async function tellAdmins(tx: Db, notice: Notice) {
  const admins = await tx.user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
  await addNotice(tx, admins.map((a) => a.id), notice);
}

/** El cambio ya está guardado: un fallo del correo se registra, pero no lo deshace. */
export async function sendMails(mails: Mail[]) {
  const results = await Promise.allSettled(mails.map(sendMail));
  for (const r of results) if (r.status === "rejected") console.error("No se pudo enviar un aviso", r.reason);
}
