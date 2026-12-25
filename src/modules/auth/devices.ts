import type { PrismaClient } from "@/generated/prisma/client";

/** Al ingresar en un dispositivo de más se cierra la sesión más antigua: una cuenta compartida deja de servir a un grupo. */
export async function closeOldSessions(db: PrismaClient, userId: string, current: string, max: number) {
  const old = await db.session.findMany({ where: { userId, id: { not: current } }, orderBy: { createdAt: "desc" }, skip: max - 1, select: { id: true } });
  if (old.length) await db.session.deleteMany({ where: { id: { in: old.map((s) => s.id) } } });
}
