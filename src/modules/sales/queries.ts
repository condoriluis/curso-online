import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/modules/db";
import { subscriptionState } from "./rules";
import { expireOrders } from "./service";
import { canSell, CURRENCY, getSettings } from "./settings";

export const settings = cache(() => getSettings(db));
export const cartCount = cache((userId: string) => db.cartItem.count({ where: { userId } }));
export const activePlans = cache(() => db.plan.findMany({ where: { active: true, currency: CURRENCY }, orderBy: { months: "asc" } }));
/** Se ofrecen planes solo si hay alguno y se puede cobrar. */
export const plansOnSale = cache(async () => (canSell(await settings()) ? activePlans() : []));

export const mySubscription = cache(async (userId: string) => {
  const [sub, s] = await Promise.all([db.subscription.findUnique({ where: { userId }, include: { plan: true } }), settings()]);
  return sub && { ...sub, state: subscriptionState(sub, s.graceDays)! };
});

export const myCart = (userId: string) =>
  db.cartItem.findMany({ where: { userId }, orderBy: [{ createdAt: "asc" }, { courseId: "asc" }], include: { course: { select: { id: true, slug: true, title: true, price: true, currency: true, status: true, instructors: { orderBy: { isOwner: "desc" }, select: { user: { select: { name: true } } } } } } } });

export async function myOrders(userId: string) {
  await expireOrders(db);
  return db.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100, include: { items: { select: { title: true } }, payments: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } } } });
}

export const orderDetail = {
  user: { select: { id: true, name: true, email: true } },
  items: { orderBy: { id: "asc" }, include: { course: { select: { slug: true } }, period: true, refunds: { orderBy: { createdAt: "desc" } } } },
  payments: { orderBy: { createdAt: "desc" }, include: { receipt: { select: { id: true, mime: true, hash: true } } } },
} satisfies Prisma.OrderInclude;
export async function findOrder(number: string) {
  await expireOrders(db);
  return db.order.findUnique({ where: { number }, include: orderDetail });
}

/** Otros pedidos con el mismo archivo o número de operación: señal de un comprobante repetido. */
export async function sameReceipt(p: { id: string; reference: string; receipt: { hash: string } | null }) {
  const or: Prisma.PaymentWhereInput[] = [...(p.receipt ? [{ receipt: { hash: p.receipt.hash } }] : []), ...(p.reference ? [{ reference: { equals: p.reference, mode: "insensitive" as const } }] : [])];
  if (!or.length) return [];
  const rows = await db.payment.findMany({ where: { id: { not: p.id }, status: { not: "REJECTED" }, OR: or }, select: { order: { select: { number: true } } }, take: 5 });
  return rows.map((r) => r.order.number);
}

export const toReview = { payments: { some: { status: "IN_REVIEW" as const } } };
export const withRefund = { items: { some: { refunds: { some: { status: "REQUESTED" as const } } } } };
/** El mes se cuenta en hora de Bolivia, que está cuatro horas detrás de UTC todo el año. */
export function monthStart(now = new Date()) {
  const local = new Date(now.getTime() - 4 * 3600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 4));
}
export async function salesSummary() {
  const since = monthStart();
  const [receipts, refunds, income, returned, subscribers] = await Promise.all([
    db.order.count({ where: toReview }), db.order.count({ where: withRefund }),
    db.order.aggregate({ where: { status: { in: ["PAID", "REFUNDED"] }, paidAt: { gte: since } }, _sum: { total: true }, _count: true }),
    db.refund.aggregate({ where: { status: "DONE", processedAt: { gte: since } }, _sum: { amount: true } }),
    db.subscription.count({ where: { currentPeriodEnd: { gt: new Date() } } }),
  ]);
  return { receipts, refunds, orders: income._count, income: (income._sum.total ?? 0) - (returned._sum.amount ?? 0), subscribers };
}
/** Ventas del mes de un instructor, ya descontada la comisión. */
export const monthEarnings = async (userId: string) => (await db.ledgerEntry.aggregate({ where: { userId, createdAt: { gte: monthStart() } }, _sum: { amount: true } }))._sum.amount ?? 0;
