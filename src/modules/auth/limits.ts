import { createHash } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";

const WINDOW = 15 * 60_000;
type Use = "ingreso" | "confirmar" | "clave";
const keyOf = (use: Use, email: string) => `cuenta|${use}|${createHash("sha256").update(email.trim().toLowerCase()).digest("hex")}`;

/** Cuenta un uso por correo y dice si todavía cabe en 15 minutos. Completa el límite por IP, que se evade cambiando de red. */
export async function allow(db: PrismaClient, use: Use, email: string, max: number, now = Date.now()) {
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("id", "key", "count", "lastRequest") VALUES (${crypto.randomUUID()}, ${keyOf(use, email)}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."lastRequest" < ${now - WINDOW} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "lastRequest" = CASE WHEN "RateLimit"."lastRequest" < ${now - WINDOW} THEN ${now} ELSE "RateLimit"."lastRequest" END
    RETURNING "count"`;
  return row!.count <= max;
}
export const forget = (db: PrismaClient, use: Use, email: string) => db.rateLimit.deleteMany({ where: { key: keyOf(use, email) } });
