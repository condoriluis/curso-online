import type { PrismaClient } from "@/generated/prisma/client";
import { pendingBytes } from "@/modules/storage/files";

const DAY = 86_400_000;
/** Borra lo que ya no sirve: sesiones y códigos vencidos, avisos de hace un año y subidas a medias. */
export async function cleanUp(db: PrismaClient, now = new Date()) {
  await db.session.deleteMany({ where: { expiresAt: { lt: now } } });
  await db.verification.deleteMany({ where: { expiresAt: { lt: now } } });
  await db.rateLimit.deleteMany({ where: { lastRequest: { lt: now.getTime() - DAY } } });
  await db.notification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 365 * DAY) } } });
  await pendingBytes("", "");
}
