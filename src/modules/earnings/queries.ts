import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { unseal } from "@/modules/crypto";
import { db } from "@/modules/db";
import type { Account } from "./schemas";

export const readAccount = (sealed: string) => unseal<Account>(sealed);
export const findAccount = async (userId: string) => {
  const row = await db.payoutAccount.findUnique({ where: { userId } });
  return row && { details: readAccount(row.details), updatedAt: row.updatedAt };
};
const entry = { item: { select: { title: true, order: { select: { number: true } } } }, course: { select: { title: true } }, payout: { select: { comments: true } }, split: { select: { start: true, end: true } } } satisfies Prisma.LedgerEntryInclude;
export type Entry = Prisma.LedgerEntryGetPayload<{ include: typeof entry }>;
const names = { SALE: "Venta", REFUND: "Reembolso", SUBSCRIPTION: "Suscripción", PAYOUT: "Retiro", ADJUSTMENT: "Ajuste" };
export const entryType = (e: Entry) => names[e.type];
/** Quien enseña no ve quién pagó: basta el curso. */
export const entryText = (e: Entry) => (e.type === "PAYOUT" ? `Referencia ${e.payout?.comments}` : e.note || e.course?.title || e.item?.title || "");
export const SIZE = 30;
export async function movements(userId: string, wanted: number) {
  const total = await db.ledgerEntry.count({ where: { userId } }), pages = Math.max(1, Math.ceil(total / SIZE)), page = Math.min(pages, Math.max(1, Math.trunc(wanted) || 1));
  return { total, page, pages, rows: await db.ledgerEntry.findMany({ where: { userId }, include: entry, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * SIZE, take: SIZE }) };
}
export const allMovements = (userId: string) => db.ledgerEntry.findMany({ where: { userId }, include: entry, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
export const myPayouts = (userId: string) => db.payout.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 });

/** Ganancias por curso desde una fecha, sin contar retiros ni ajustes. */
export const byCourse = (userId: string, since: Date) => db.$queryRaw<{ title: string; amount: number; sales: number }[]>`
  SELECT c."title", SUM(l."amount")::int AS amount, COUNT(*) FILTER (WHERE l."type" = 'SALE')::int AS sales
  FROM "LedgerEntry" l LEFT JOIN "OrderItem" i ON i."id" = l."itemId" JOIN "Course" c ON c."id" = COALESCE(l."courseId", i."courseId")
  WHERE l."userId" = ${userId} AND l."createdAt" >= ${since} AND l."type" IN ('SALE', 'REFUND', 'SUBSCRIPTION')
  GROUP BY c."id", c."title" ORDER BY amount DESC, c."title"`;

export type Owed = { id: string; name: string; pending: number; available: number; total: number };
/** Saldo de cada persona, de mayor a menor. */
export const balances = () => db.$queryRaw<Owed[]>`
  SELECT u."id", u."name", s.pending, (s.total - s.pending - COALESCE(p.requested, 0))::int AS available, s.total
  FROM (SELECT "userId", SUM("amount")::int AS total, COALESCE(SUM("amount") FILTER (WHERE "availableAt" > now() AT TIME ZONE 'UTC'), 0)::int AS pending FROM "LedgerEntry" GROUP BY "userId") s
  JOIN "User" u ON u."id" = s."userId" LEFT JOIN (SELECT "userId", SUM("amount") AS requested FROM "Payout" WHERE "status" = 'REQUESTED' GROUP BY "userId") p ON p."userId" = u."id"
  ORDER BY s.total DESC, u."name"`;
