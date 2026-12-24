import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit } from "@/modules/audit";

export type UserChange = "make-admin" | "remove-admin" | "suspend" | "reactivate" | "revoke-sessions";
export class RuleError extends Error {}

export async function changeUser(db: PrismaClient, actorId: string, targetId: string, change: UserChange) {
  if (actorId === targetId) throw new RuleError("No puedes aplicar este cambio a tu propia cuenta.");
  await db.$transaction(async (tx: Prisma.TransactionClient) => {
    // Bloquea a los administradores: dos cambios simultáneos no pueden dejar el sitio sin ninguno.
    const admins = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "User" WHERE "role" = 'ADMIN' AND "status" = 'ACTIVE' ORDER BY "id" FOR UPDATE`;
    if (!admins.some((a) => a.id === actorId)) throw new RuleError("Ya no tienes permiso para hacer este cambio.");
    const target = await tx.user.findUnique({ where: { id: targetId }, select: { role: true, status: true, emailVerified: true, deletedAt: true } });
    if (!target || target.deletedAt) throw new RuleError("Esa cuenta ya no existe.");
    if (change === "make-admin" && (!target.emailVerified || target.status !== "ACTIVE"))
      throw new RuleError("La cuenta debe estar activa y con el correo confirmado.");

    const data = {
      "make-admin": { role: "ADMIN" as const },
      "remove-admin": { role: "USER" as const },
      suspend: { status: "SUSPENDED" as const },
      reactivate: { status: "ACTIVE" as const },
      "revoke-sessions": {},
    }[change];
    await tx.user.update({ where: { id: targetId }, data });
    if (change !== "reactivate") await tx.session.deleteMany({ where: { userId: targetId } });
    await audit(tx, { actorId, action: `user.${change}`, targetType: "User", targetId, detail: { role: target.role, status: target.status } });
  });
}
