import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { sendMail, type Mail } from "./mail";

export type Notice = { title: string; body?: string; href: string };

export async function addNotice(tx: Prisma.TransactionClient | PrismaClient, userIds: string[], notice: Notice) {
  await tx.notification.createMany({ data: userIds.map((userId) => ({ userId, ...notice, body: notice.body?.slice(0, 300) })) });
}

/** El cambio ya está guardado: un fallo del correo se registra, pero no lo deshace. */
export async function sendMails(mails: Mail[]) {
  const results = await Promise.allSettled(mails.map(sendMail));
  for (const r of results) if (r.status === "rejected") console.error("No se pudo enviar un aviso", r.reason);
}
