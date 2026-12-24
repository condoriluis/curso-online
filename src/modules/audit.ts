import type { Prisma } from "@/generated/prisma/client";

type Entry = {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  detail?: Prisma.InputJsonValue;
};

/** Recibe la transacción para que el cambio y su registro se guarden juntos. */
export const audit = (tx: Prisma.TransactionClient, entry: Entry) => tx.auditLog.create({ data: entry });
