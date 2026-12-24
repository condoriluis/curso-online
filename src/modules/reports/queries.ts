import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/modules/db";
import { buckets, type Range } from "./range";

type Sums = { orders: number; gross: number; discount: number; refunds: number };
/** Una fila por compra cobrada y otra por reembolso hecho, cada una en su fecha. */
const facts = ({ from, to }: Range) => Prisma.sql`
  SELECT o."paidAt" AS at, o."id" AS "orderId", i."courseId", i."title", i."price" AS gross, i."discount" AS discount, 0 AS refund
    FROM "OrderItem" i JOIN "Order" o ON o."id" = i."orderId" WHERE o."status" IN ('PAID', 'REFUNDED') AND o."paidAt" >= ${from} AND o."paidAt" < ${to}
  UNION ALL
  SELECT r."processedAt", NULL, i."courseId", i."title", 0, 0, r."amount"
    FROM "Refund" r JOIN "OrderItem" i ON i."id" = r."itemId" WHERE r."status" = 'DONE' AND r."processedAt" >= ${from} AND r."processedAt" < ${to}`;
const sums = Prisma.sql`COUNT(DISTINCT f."orderId")::int AS orders, COALESCE(SUM(f.gross), 0)::int AS gross, COALESCE(SUM(f.discount), 0)::int AS discount, COALESCE(SUM(f.refund), 0)::int AS refunds`;
export const net = (s: Sums) => s.gross - s.discount - s.refunds;

export async function byPeriod(range: Range) {
  const rows = await db.$queryRaw<(Sums & { bucket: string })[]>`
    SELECT to_char(date_trunc(${range.unit}, f.at - interval '4 hours'), 'YYYY-MM-DD') AS bucket, ${sums} FROM (${facts(range)}) f GROUP BY 1`;
  const found = new Map(rows.map((r) => [r.bucket, r]));
  return buckets(range).map((bucket) => found.get(bucket) ?? { bucket, orders: 0, gross: 0, discount: 0, refunds: 0 });
}
export const byProduct = (range: Range) => db.$queryRaw<(Sums & { title: string; sold: number })[]>`
  SELECT COALESCE(c."title", f."title") AS title, COUNT(*) FILTER (WHERE f."orderId" IS NOT NULL)::int AS sold, ${sums}
  FROM (${facts(range)}) f LEFT JOIN "Course" c ON c."id" = f."courseId" GROUP BY f."courseId", COALESCE(c."title", f."title") ORDER BY SUM(f.gross - f.discount - f.refund) DESC, 1`;
export const byInstructor = ({ from, to }: Range) => db.$queryRaw<{ id: string; name: string; sales: number; subscriptions: number; refunds: number; adjustments: number; total: number; payouts: number }[]>`
  SELECT u."id", u."name", COALESCE(SUM(l."amount") FILTER (WHERE l."type" = 'SALE'), 0)::int AS sales, COALESCE(SUM(l."amount") FILTER (WHERE l."type" = 'SUBSCRIPTION'), 0)::int AS subscriptions,
    COALESCE(SUM(l."amount") FILTER (WHERE l."type" = 'REFUND'), 0)::int AS refunds, COALESCE(SUM(l."amount") FILTER (WHERE l."type" = 'ADJUSTMENT'), 0)::int AS adjustments,
    COALESCE(SUM(l."amount") FILTER (WHERE l."type" <> 'PAYOUT'), 0)::int AS total, COALESCE(-SUM(l."amount") FILTER (WHERE l."type" = 'PAYOUT'), 0)::int AS payouts
  FROM "LedgerEntry" l JOIN "User" u ON u."id" = l."userId" WHERE l."createdAt" >= ${from} AND l."createdAt" < ${to} GROUP BY u."id" ORDER BY total DESC, u."name"`;
/** Detalle para contabilidad: una fila por compra. */
export const soldItems = ({ from, to }: Range) => db.orderItem.findMany({
  where: { order: { status: { in: ["PAID", "REFUNDED"] }, paidAt: { gte: from, lt: to } } }, orderBy: [{ order: { paidAt: "asc" } }, { id: "asc" }],
  include: { order: { include: { user: { select: { name: true, email: true } }, payments: { where: { status: "APPROVED" }, select: { reference: true } } } }, refunds: { where: { status: "DONE" } } },
});
