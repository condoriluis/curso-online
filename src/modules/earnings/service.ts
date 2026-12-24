import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit } from "@/modules/audit";
import { canUseAdmin, isActive, type Actor } from "@/modules/auth/policy";
import { RuleError } from "@/modules/authoring/service";
import { seal } from "@/modules/crypto";
import { money } from "@/modules/format";
import { addNotice, tellAdmins } from "@/modules/notices";
import { addDays, addMonths, earnings, type Share } from "@/modules/sales/rules";
import type { Post } from "@/modules/sales/service";
import { CURRENCY, getSettings } from "@/modules/sales/settings";
import { balance, divide, monthShare } from "./rules";
import type { Account } from "./schemas";

type Tx = Prisma.TransactionClient;
type Db = PrismaClient | Tx;
const requireAdmin = (a: Actor) => { if (!canUseAdmin(a)) throw new RuleError("No tienes permiso para esto."); };
const lockUser = (tx: Tx, id: string) => tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id} FOR UPDATE`;
const PAGE = "/instructor/ganancias";

export async function balanceOf(db: Db, userId: string, now = new Date()) {
  const [matured, pending, requested, paid] = await Promise.all([
    db.ledgerEntry.aggregate({ where: { userId, availableAt: { lte: now } }, _sum: { amount: true } }),
    db.ledgerEntry.aggregate({ where: { userId, availableAt: { gt: now } }, _sum: { amount: true } }),
    db.payout.aggregate({ where: { userId, status: "REQUESTED" }, _sum: { amount: true } }),
    db.ledgerEntry.aggregate({ where: { userId, type: "PAYOUT" }, _sum: { amount: true } }),
  ]);
  return { ...balance({ matured: matured._sum.amount ?? 0, pending: pending._sum.amount ?? 0, requested: requested._sum.amount ?? 0 }), paid: 0 - (paid._sum.amount ?? 0) };
}

/* Retiros */
export async function savePayoutAccount(db: PrismaClient, actor: Actor, input: Account): Promise<Post[]> {
  if (!isActive(actor)) throw new RuleError("Tu cuenta no está activa.");
  return db.$transaction(async (tx) => {
    const before = await tx.payoutAccount.findUnique({ where: { userId: actor.id } });
    const details = seal(input);
    const { user } = await tx.payoutAccount.upsert({ where: { userId: actor.id }, create: { userId: actor.id, details }, update: { details }, include: { user: { select: { email: true } } } });
    // La auditoría dice que cambió, no a qué cuenta.
    await audit(tx, { actorId: actor.id, action: "payout.account", targetType: "User", targetId: actor.id });
    if (!before) return [];
    const title = "Cambió tu cuenta para recibir retiros", text = "Si no fuiste tú, cambia tu contraseña y escribe a la administración cuanto antes.";
    await addNotice(tx, [actor.id], { title, body: text, href: PAGE });
    return [{ to: user.email, subject: title, text, href: PAGE, action: "Revisar mi cuenta" }];
  });
}

export async function requestPayout(db: PrismaClient, actor: Actor, amount: number, now = new Date()) {
  if (!isActive(actor)) throw new RuleError("Tu cuenta no está activa.");
  await db.$transaction(async (tx) => {
    await lockUser(tx, actor.id);
    const [{ payoutMin }, account, { available }] = [await getSettings(tx), await tx.payoutAccount.findUnique({ where: { userId: actor.id }, include: { user: { select: { name: true } } } }), await balanceOf(tx, actor.id, now)];
    if (await tx.payout.count({ where: { userId: actor.id, status: "REQUESTED" } })) throw new RuleError("Ya tienes un retiro en proceso.");
    if (!account) throw new RuleError("Primero guarda la cuenta donde quieres recibir el dinero.");
    if (amount < payoutMin * 100) throw new RuleError(`El retiro mínimo es de ${money(payoutMin * 100, CURRENCY)}.`, "amount");
    if (amount > available) throw new RuleError(`Tienes ${available > 0 ? money(available, CURRENCY) : "Bs 0"} disponibles.`, "amount");
    await tx.payout.create({ data: { userId: actor.id, amount, currency: CURRENCY, details: account.details, createdAt: now } });
    await tellAdmins(tx, { title: `Retiro solicitado: ${account.user.name}`, body: money(amount, CURRENCY), href: "/admin/retiros" });
  });
}

export async function cancelPayout(db: PrismaClient, actor: Actor, id: string) {
  const { count } = await db.payout.updateMany({ where: { id, userId: actor.id, status: "REQUESTED", startedAt: null }, data: { status: "CANCELLED", processedAt: new Date() } });
  if (!count) throw new RuleError("Ese retiro ya no se puede cancelar.");
}

/** Primer paso del pago: comprueba el saldo e impide cancelar mientras se hace la transferencia. */
export async function startPayout(db: PrismaClient, admin: Actor, id: string, now = new Date()) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    const found = await tx.payout.findUnique({ where: { id } });
    if (!found) throw new RuleError("Ese retiro no existe.");
    await lockUser(tx, found.userId);
    // Un reembolso pudo bajar el saldo después del pedido.
    const { available, requested } = await balanceOf(tx, found.userId, now);
    if (available + requested < found.amount) throw new RuleError(`Su saldo bajó a ${available + requested > 0 ? money(available + requested, found.currency) : "Bs 0"}. Recházalo para que pida otro monto.`);
    const { count } = await tx.payout.updateMany({ where: { id, status: "REQUESTED", startedAt: null }, data: { startedAt: now } });
    if (!count) throw new RuleError("Ese retiro ya cambió. Recarga la página.");
  });
}

/** Registra que se transfirió el dinero, o rechaza el pedido y libera el saldo. */
export async function resolvePayout(db: PrismaClient, admin: Actor, id: string, paid: boolean, comments: string, now = new Date()): Promise<Post[]> {
  requireAdmin(admin);
  if (!comments) throw new RuleError(paid ? "Escribe la referencia de la transferencia." : "Explica el motivo.", "comments");
  return db.$transaction(async (tx) => {
    const found = await tx.payout.findUnique({ where: { id } });
    if (!found) throw new RuleError("Ese retiro no existe.");
    await lockUser(tx, found.userId);
    const payout = await tx.payout.findUniqueOrThrow({ where: { id }, include: { user: { select: { name: true, email: true } } } });
    if (payout.status !== "REQUESTED") throw new RuleError("Ese retiro ya se resolvió.");
    if (paid) {
      if (!payout.startedAt) throw new RuleError("Primero empieza el pago.");
      // El dinero ya salió: se descuenta aunque un reembolso haya bajado el saldo mientras tanto.
      await tx.ledgerEntry.create({ data: { userId: payout.userId, type: "PAYOUT", amount: -payout.amount, currency: payout.currency, availableAt: now, createdAt: now, payoutId: id } });
    }
    await tx.payout.update({ where: { id }, data: { status: paid ? "PAID" : "REJECTED", comments, processedBy: admin.id, processedAt: now } });
    await audit(tx, { actorId: admin.id, action: paid ? "payout.pay" : "payout.reject", targetType: "User", targetId: payout.userId, detail: { name: payout.user.name, amount: payout.amount, comments } });
    const amount = money(payout.amount, payout.currency), title = paid ? `Te transferimos ${amount}` : `No pudimos hacer tu retiro de ${amount}`, text = paid ? `Referencia: ${comments}` : `${comments} El monto volvió a tu saldo disponible.`;
    await addNotice(tx, [payout.userId], { title, body: text, href: PAGE });
    return [{ to: payout.user.email, subject: title, text, href: PAGE, action: "Ver mis ganancias" }];
  });
}

/** Corrección manual, a favor o en contra. */
export async function adjust(db: PrismaClient, admin: Actor, userId: string, amount: number, note: string, now = new Date()) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) throw new RuleError("Esa cuenta no existe.");
    await tx.ledgerEntry.create({ data: { userId, type: "ADJUSTMENT", amount, currency: CURRENCY, availableAt: now, createdAt: now, note } });
    await audit(tx, { actorId: admin.id, action: "ledger.adjust", targetType: "User", targetId: userId, detail: { name: user.name, amount, note } });
    await addNotice(tx, [userId], { title: amount > 0 ? `Sumamos ${money(amount, CURRENCY)} a tu saldo` : `Descontamos ${money(-amount, CURRENCY)} de tu saldo`, body: note, href: PAGE });
  });
}

/** Rige para los pedidos que se creen desde ahora. */
export async function setCommission(db: PrismaClient, admin: Actor, userId: string, pct: number | null) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    const profile = await tx.instructorProfile.findUnique({ where: { userId }, include: { user: { select: { name: true } } } });
    if (!profile) throw new RuleError("Esa cuenta no es de un instructor.");
    if (profile.commissionPct === pct) return;
    await tx.instructorProfile.update({ where: { userId }, data: { commissionPct: pct } });
    await audit(tx, { actorId: admin.id, action: "instructor.commission", targetType: "User", targetId: userId, detail: { name: profile.user.name, before: profile.commissionPct, after: pct } });
    await addNotice(tx, [userId], { title: "Cambió la comisión de tus ventas", body: `Desde ahora es ${pct ?? (await getSettings(tx)).commissionPct} %. Las ventas anteriores no cambian.`, href: PAGE });
  });
}

/* Suscripciones */
const day = (d: Date) => d.toISOString().slice(0, 10);
/**
 * Segundos estudiados por curso, de los cursos abiertos con la suscripción. Los videos cuentan por tiempo visto;
 * lecturas, archivos y cuestionarios, por su duración al completarlos, hasta 30 minutos cada uno.
 */
const studied = (tx: Tx, userId: string, from: Date, to: Date) => tx.$queryRaw<{ courseId: string; seconds: number }[]>`
  SELECT s."courseId", SUM(s.seconds)::int AS seconds FROM (
    SELECT w."courseId", w."seconds" AS seconds FROM "WatchTime" w WHERE w."userId" = ${userId} AND w."date" >= ${day(from)}::date AND w."date" < ${day(to)}::date
    UNION ALL
    SELECT m."courseId", LEAST(l."durationSec", 1800) FROM "LessonProgress" p JOIN "Lesson" l ON l."id" = p."lessonId" JOIN "Module" m ON m."id" = l."moduleId"
      WHERE p."userId" = ${userId} AND l."type" <> 'VIDEO' AND p."completedAt" >= ${day(from)}::date AND p."completedAt" < ${day(to)}::date
  ) s JOIN "Enrollment" e ON e."courseId" = s."courseId" AND e."userId" = ${userId} AND e."source" = 'SUBSCRIPTION'
  GROUP BY s."courseId" HAVING SUM(s.seconds) > 0 ORDER BY s."courseId"`;

async function splitMonth(db: PrismaClient, periodId: string, orderId: string, now: Date) {
  return db.$transaction(async (tx) => {
    // El mismo bloqueo que usa un reembolso: nunca se reparte lo que se está devolviendo.
    await tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
    const p = await tx.subscriptionPeriod.findUniqueOrThrow({ where: { id: periodId }, include: { orderItem: { include: { order: true } }, splits: { orderBy: { index: "desc" }, take: 1 } } });
    if (p.refundedAt || !p.nextSplitAt || p.nextSplitAt > now) return false;
    const item = p.orderItem, months = item.months!, last = p.splits[0], index = last ? last.index + 1 : 0;
    const start = addMonths(p.start, index), end = index + 1 === months ? p.end : addMonths(p.start, index + 1);
    // Un mes sin estudio pasa su monto al siguiente. Si nunca estudia, queda para la plataforma.
    const amount = monthShare(item.price - item.discount, months, index) + (last && !last.seconds ? last.amount : 0);
    const rows = await studied(tx, item.order.userId, start, end);
    const split = await tx.subscriptionSplit.create({ data: { periodId, index, start, end, amount, seconds: rows.reduce((s, r) => s + r.seconds, 0) } });
    const courses = await tx.course.findMany({ where: { id: { in: rows.map((r) => r.courseId) } }, include: { instructors: { orderBy: { isOwner: "desc" } } } });
    const own = new Map((item.shares as { userId: string; commissionPct: number }[]).map((s) => [s.userId, s.commissionPct]));
    const { refundDays } = await getSettings(tx);
    const availableAt = new Date(Math.max(now.getTime(), addDays(item.order.paidAt!, refundDays).getTime()));
    const parts = divide(amount, rows.map((r) => r.seconds));
    const data = rows.flatMap((r, i) => {
      const team: Share[] = courses.find((c) => c.id === r.courseId)!.instructors.map((t) => ({ userId: t.userId, pct: t.sharePct }));
      return earnings(parts[i]!, own.get(team[0]?.userId ?? "") ?? item.commissionPct, team).map((e) => ({ ...e, type: "SUBSCRIPTION" as const, currency: item.order.currency, availableAt, createdAt: now, itemId: item.id, splitId: split.id, courseId: r.courseId }));
    });
    await tx.ledgerEntry.createMany({ data });
    await tx.subscriptionPeriod.update({ where: { id: periodId }, data: { nextSplitAt: index + 1 === months ? null : index + 2 === months ? p.end : addMonths(p.start, index + 2) } });
    return true;
  });
}

/** Reparte cada mes de suscripción que ya terminó. Repetirlo no duplica nada. */
export async function splitSubscriptions(db: PrismaClient, now = new Date()) {
  let done = 0;
  for (let cursor: string | undefined; ; ) {
    const due = await db.subscriptionPeriod.findMany({ where: { nextSplitAt: { lte: now }, refundedAt: null }, orderBy: { id: "asc" }, take: 200, ...(cursor && { cursor: { id: cursor }, skip: 1 }), include: { orderItem: { select: { orderId: true } } } });
    if (!due.length) return done;
    // Si la tarea no corrió durante meses, se pone al día.
    for (const p of due) while (await splitMonth(db, p.id, p.orderItem.orderId, now)) done += 1;
    cursor = due.at(-1)!.id;
  }
}
