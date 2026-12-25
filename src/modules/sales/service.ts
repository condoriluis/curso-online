import type { Coupon, Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit } from "@/modules/audit";
import { canUseAdmin, isActive, type Actor } from "@/modules/auth/policy";
import { RuleError } from "@/modules/authoring/service";
import { enrollmentOf } from "@/modules/learning/access";
import { money } from "@/modules/format";
import { addNotice, tellAdmins } from "@/modules/notices";
import { addDays, addMonths, applyCoupon, earnings, newOrderNumber, normalizeCoupon, subscriptionState, totals, type Line, type Share } from "./rules";
import { canSell, CURRENCY, getSettings, salesSettings, type SalesSettings } from "./settings";

type Tx = Prisma.TransactionClient;
type Db = PrismaClient | Tx;
/** Correos por enviar cuando la transacción ya está guardada. `href` es una ruta del sitio. */
export type Post = { to: string; subject: string; text: string; href: string; action: string };

const requireAdmin = (a: Actor) => { if (!canUseAdmin(a)) throw new RuleError("No tienes permiso para esto."); };
const lockUser = (tx: Tx, id: string) => tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id} FOR UPDATE`;
const lockOrder = (tx: Tx, id: string) => tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
const href = (number: string) => `/pedidos/${number}`;
/** Un curso se vende en un solo pedido abierto a la vez. */
const open = { status: "PENDING" as const };

/** Quien envió su comprobante a tiempo no pierde el pedido mientras espera respuesta. */
export const expireOrders = (db: Db, now = new Date()) =>
  db.order.updateMany({ where: { ...open, expiresAt: { lt: now }, payments: { none: { status: "IN_REVIEW" } } }, data: { status: "EXPIRED" } });

/* Carrito */
async function checkBuyable(db: Db, actor: Actor, courseId: string) {
  if (!(await getSettings(db)).sellCourses) throw new RuleError("Los cursos se estudian con una suscripción, no por separado.");
  const course = await db.course.findUnique({ where: { id: courseId }, include: { instructors: { orderBy: { isOwner: "desc" }, include: { user: { select: { status: true } } } } } });
  if (!course || course.status !== "PUBLISHED" || course.instructors[0]?.user.status !== "ACTIVE") throw new RuleError("Este curso ya no está a la venta.");
  if (course.price === 0) throw new RuleError(`“${course.title}” es gratuito: inscríbete desde su página.`);
  if (course.currency !== CURRENCY) throw new RuleError(`“${course.title}” todavía no tiene precio en bolivianos.`);
  if (course.instructors.some((i) => i.userId === actor.id)) throw new RuleError("Enseñas este curso: ya puedes ver todas sus clases.");
  const { enrollment, standing } = await enrollmentOf(db, actor.id, course);
  if (standing === "REVOKED") throw new RuleError("Se retiró tu acceso a este curso. Escribe a la administración para recuperarlo.");
  if (standing === "ACTIVE" && enrollment!.source !== "SUBSCRIPTION") throw new RuleError(`Ya tienes “${course.title}”.`);
  const pending = await db.order.findFirst({ where: { ...open, userId: actor.id, items: { some: { courseId } } }, select: { number: true } });
  if (pending) throw new RuleError(`“${course.title}” ya está en tu pedido ${pending.number}, que espera el pago.`);
  return course;
}

export async function addToCart(db: PrismaClient, actor: Actor, courseId: string) {
  if (!isActive(actor)) throw new RuleError("Tu cuenta no está activa.");
  await expireOrders(db);
  await checkBuyable(db, actor, courseId);
  if ((await db.cartItem.count({ where: { userId: actor.id, courseId: { not: courseId } } })) >= 20) throw new RuleError("El carrito admite hasta 20 cursos.");
  await db.cartItem.createMany({ data: { userId: actor.id, courseId }, skipDuplicates: true });
}
export const removeFromCart = (db: PrismaClient, actor: Actor, courseId: string) => db.cartItem.deleteMany({ where: { userId: actor.id, courseId } });

/* Cálculo del pedido */
type Want = { planId: string | null; code: string };

async function checkUses(db: Db, userId: string, c: Coupon) {
  const used = { couponId: c.id, order: { status: { in: ["PENDING", "PAID", "REFUNDED"] as ("PENDING" | "PAID" | "REFUNDED")[] } } };
  if (c.maxUses !== null && (await db.couponRedemption.count({ where: used })) >= c.maxUses) throw new RuleError("Ese cupón ya se agotó.", "code");
  if ((await db.couponRedemption.count({ where: { ...used, userId } })) >= c.perUser) throw new RuleError("Ya usaste ese cupón.", "code");
}
async function findCoupon(db: Db, userId: string, code: string, now: Date): Promise<Coupon> {
  const no = (m: string) => new RuleError(m, "code");
  const c = await db.coupon.findUnique({ where: { code } });
  if (!c || !c.active || (c.startsAt && now < c.startsAt)) throw no("Ese cupón no existe o no está activo.");
  if (c.endsAt && now > c.endsAt) throw no("Ese cupón ya venció.");
  await checkUses(db, userId, c);
  return c;
}

/** Calcula el pedido con los precios de este momento. Es lo único que decide cuánto se cobra. */
export async function quote(db: Db, actor: Actor, want: Want, now = new Date()) {
  const lines: (Line & { months: number | null; shares: Share[] })[] = [];
  if (want.planId) {
    const plan = await db.plan.findUnique({ where: { id: want.planId } });
    if (!plan?.active || plan.currency !== CURRENCY) throw new RuleError("Ese plan ya no está disponible.");
    const pending = await db.order.findFirst({ where: { ...open, userId: actor.id, items: { some: { planId: { not: null } } } }, select: { number: true } });
    if (pending) throw new RuleError(`Tu pedido ${pending.number} ya incluye una suscripción y espera el pago.`);
    lines.push({ courseId: null, planId: plan.id, title: `Suscripción ${plan.name}`, price: plan.price, discount: 0, months: plan.months, shares: [] });
  } else {
    const cart = await db.cartItem.findMany({ where: { userId: actor.id }, orderBy: [{ createdAt: "asc" }, { courseId: "asc" }] });
    if (!cart.length) throw new RuleError("Tu carrito está vacío.");
    for (const item of cart) {
      const c = await checkBuyable(db, actor, item.courseId);
      lines.push({ courseId: c.id, planId: null, title: c.title, price: c.price, discount: 0, months: null, shares: c.instructors.map((i) => ({ userId: i.userId, pct: i.sharePct })) });
    }
  }
  const code = normalizeCoupon(want.code);
  const coupon = code ? await findCoupon(db, actor.id, code, now) : null;
  const priced = coupon ? applyCoupon(lines, coupon).map((l, i) => ({ ...lines[i]!, discount: l.discount })) : lines;
  const sum = totals(priced);
  if (coupon && !sum.discount) throw new RuleError(want.planId ? "Ese cupón no sirve para suscripciones." : "Ese cupón no sirve para estos cursos.", "code");
  return { lines: priced, coupon, ...sum };
}

export async function createOrder(db: PrismaClient, actor: Actor, input: Want & { expectedTotal: number; billingName: string; billingTaxId: string }, now = new Date()) {
  if (!isActive(actor)) throw new RuleError("Tu cuenta no está activa.");
  return db.$transaction(async (tx) => {
    // Un doble clic espera aquí y encuentra el carrito vacío o el pedido ya abierto.
    await lockUser(tx, actor.id);
    await expireOrders(tx, now);
    const settings = await getSettings(tx);
    if (input.code) await tx.$queryRaw`SELECT 1 FROM "Coupon" WHERE "code" = ${normalizeCoupon(input.code)} FOR UPDATE`;
    const q = await quote(tx, actor, input, now);
    if (q.total !== input.expectedTotal) throw new RuleError(`El total cambió a ${money(q.total, CURRENCY)}. Revísalo y vuelve a confirmar.`);
    if (q.total > 0 && !canSell(settings)) throw new RuleError("Todavía no hay un medio de pago disponible.");
    // La comisión propia del titular reemplaza a la general, y queda copiada en el pedido.
    const own = new Map((await tx.instructorProfile.findMany({ where: { commissionPct: { not: null } }, select: { userId: true, commissionPct: true } })).map((p) => [p.userId, p.commissionPct!]));
    const terms = (l: (typeof q.lines)[number]) => l.planId
      ? { commissionPct: settings.commissionPct, shares: [...own].map(([userId, commissionPct]) => ({ userId, commissionPct })) }
      : { commissionPct: own.get(l.shares[0]?.userId ?? "") ?? settings.commissionPct, shares: l.shares };
    const order = await tx.order.create({
      data: {
        number: newOrderNumber(), userId: actor.id, subtotal: q.subtotal, discount: q.discount, total: q.total, currency: CURRENCY, couponCode: q.coupon?.code, billingName: input.billingName, billingTaxId: input.billingTaxId,
        createdAt: now, expiresAt: new Date(now.getTime() + settings.orderHours * 3600_000),
        items: { create: q.lines.map((l) => ({ courseId: l.courseId, planId: l.planId, title: l.title, price: l.price, discount: l.discount, months: l.months, ...terms(l) })) },
        ...(q.coupon && { redemption: { create: { couponId: q.coupon.id, userId: actor.id } } }),
      },
      include: { user: true },
    });
    if (!input.planId) await tx.cartItem.deleteMany({ where: { userId: actor.id } });
    const posts = q.total === 0 ? await settle(tx, order.id, now)
      : [{ to: order.user.email, subject: `Pedido ${order.number}: falta tu pago`, text: `Paga ${money(q.total, CURRENCY)} por QR o transferencia y envía el comprobante desde la página del pedido.`, href: href(order.number), action: "Ver cómo pagar" }];
    return { number: order.number, posts };
  });
}

export async function cancelOrder(db: PrismaClient, actor: Actor, number: string) {
  await db.$transaction(async (tx) => {
    const order = await mine(tx, actor, number);
    if (order.status !== "PENDING") throw new RuleError("Este pedido ya no se puede cancelar.");
    if (order.payments.some((p) => p.status === "IN_REVIEW")) throw new RuleError("Estamos revisando tu comprobante. Espera la respuesta antes de cancelar.");
    await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
  });
}

/** Devuelve el pedido propio, bloqueado. */
async function mine(tx: Tx, actor: Actor, number: string) {
  const found = isActive(actor) ? await tx.order.findUnique({ where: { number }, select: { id: true, userId: true } }) : null;
  if (found?.userId !== actor.id) throw new RuleError("No encontramos ese pedido.");
  await lockOrder(tx, found.id);
  await expireOrders(tx);
  return tx.order.findUniqueOrThrow({ where: { id: found.id }, include: { payments: true, items: true } });
}

/* Pago */
/** Marca pagado, da acceso y asienta ganancias. Quien llama debe tener bloqueado el pedido. */
async function settle(tx: Tx, orderId: string, now: Date): Promise<Post[]> {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { user: true, items: { include: { course: { select: { title: true, slug: true } } } } } });
  if (order.status === "PAID" || order.status === "REFUNDED") return [];
  const settings = await getSettings(tx);
  await tx.order.update({ where: { id: orderId }, data: { status: "PAID", paidAt: now } });
  const posts: Post[] = [{ to: order.user.email, subject: `Pedido ${order.number} confirmado`, text: `Ya tienes acceso a: ${order.items.map((i) => i.title).join(", ")}.`, href: "/aprender", action: "Empezar a estudiar" }];
  await addNotice(tx, [order.userId], { title: `Pedido ${order.number} confirmado`, body: "Ya tienes acceso.", href: href(order.number) });
  for (const item of order.items) {
    if (item.planId) { await extend(tx, order.userId, item.planId, item.id, item.months!, settings, now); continue; }
    const key = { userId: order.userId, courseId: item.courseId! };
    const current = await tx.enrollment.findUnique({ where: { userId_courseId: key } });
    // Lo comprado es permanente: reemplaza al acceso por suscripción, pero no a otro ya permanente.
    if (!current) await tx.enrollment.create({ data: { ...key, source: "PURCHASE" } });
    else if (current.status === "REVOKED" || current.source === "SUBSCRIPTION") await tx.enrollment.update({ where: { id: current.id }, data: { status: "ACTIVE", source: "PURCHASE" } });
    await tx.cartItem.deleteMany({ where: key });

    const parts = earnings(item.price - item.discount, item.commissionPct, item.shares as Share[]);
    await tx.ledgerEntry.createMany({ data: parts.map((p) => ({ userId: p.userId, type: "SALE" as const, amount: p.amount, currency: order.currency, itemId: item.id, availableAt: addDays(now, settings.refundDays), createdAt: now })) });
    for (const p of parts) {
      const title = `Vendiste “${item.title}”`, body = `Ganaste ${money(p.amount, order.currency)}.`;
      await addNotice(tx, [p.userId], { title, body, href: "/instructor/ganancias" });
      const to = await tx.user.findFirst({ where: { id: p.userId, status: "ACTIVE", emailNotices: true }, select: { email: true } });
      if (to) posts.push({ to: to.email, subject: title, text: `${body} Estará disponible al terminar el plazo de reembolso.`, href: "/instructor/ganancias", action: "Ver mis ganancias" });
    }
  }
  return posts;
}

/** Suma el período pagado. Si la suscripción sigue vigente, empieza donde termina el actual. */
async function extend(tx: Tx, userId: string, planId: string, itemId: string, months: number, settings: SalesSettings, now: Date) {
  await lockUser(tx, userId);
  const sub = await tx.subscription.findUnique({ where: { userId } });
  const state = subscriptionState(sub, settings.graceDays, now);
  const start = state && state !== "ENDED" ? sub!.currentPeriodEnd : now;
  const end = addMonths(start, months);
  const { id } = await tx.subscription.upsert({ where: { userId }, create: { userId, planId, currentPeriodEnd: end }, update: { planId, currentPeriodEnd: end, cancelledAt: null } });
  await tx.subscriptionPeriod.create({ data: { subscriptionId: id, orderItemId: itemId, start, end, nextSplitAt: months === 1 ? end : addMonths(start, 1) } });
}

const LATE_DAYS = 7;
/** Pagar tarde también se acredita: el dinero ya llegó. Pero no sirve para repetir un cupón ni para conservar un precio viejo. */
async function reopen(tx: Tx, order: { id: string; userId: string; expiresAt: Date }, now: Date) {
  if (now > addDays(order.expiresAt, LATE_DAYS)) throw new RuleError("Este pedido venció hace demasiado. Si ya pagaste, escribe a la administración; si no, haz un pedido nuevo.");
  const redemption = await tx.couponRedemption.findUnique({ where: { orderId: order.id } });
  if (redemption) {
    await tx.$queryRaw`SELECT 1 FROM "Coupon" WHERE "id" = ${redemption.couponId} FOR UPDATE`;
    await checkUses(tx, order.userId, await tx.coupon.findUniqueOrThrow({ where: { id: redemption.couponId } })).catch((e) => {
      throw e instanceof RuleError ? new RuleError("Este pedido venció y su cupón ya se usó. Si ya pagaste, escribe a la administración; si no, haz un pedido nuevo.") : e;
    });
  }
  await tx.order.update({ where: { id: order.id }, data: { status: "PENDING" } });
}

/** `file` ya está guardado; si esto falla, quien llama debe borrarlo. */
export const NEEDS_REFERENCE = "Escribe el número de operación que aparece en tu comprobante.";
/** Solo letras y números: "123 456" y "123-456" son la misma operación. */
export const cleanReference = (raw: string) => raw.normalize("NFKC").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 60);
export async function submitReceipt(db: PrismaClient, actor: Actor, number: string, reference: string, file: { id: string; mime: string; size: number; hash: string }, now = new Date()) {
  await db.$transaction(async (tx) => {
    const order = await mine(tx, actor, number);
    if (order.status !== "PENDING" && order.status !== "EXPIRED") throw new RuleError("Este pedido ya no espera un pago.");
    if (cleanReference(reference).length < 4) throw new RuleError(NEEDS_REFERENCE);
    if (order.payments.some((p) => p.status === "IN_REVIEW")) throw new RuleError("Ya recibimos un comprobante y lo estamos revisando.");
    if (order.payments.length >= 5) throw new RuleError("Enviaste varios comprobantes para este pedido. Escribe a la administración.");
    if (order.status === "EXPIRED") await reopen(tx, order, now);
    await tx.upload.create({ data: { ...file, ownerId: actor.id, kind: "RECEIPT" } });
    await tx.payment.create({ data: { orderId: order.id, amount: order.total, reference: cleanReference(reference), receiptId: file.id } });
    await tellAdmins(tx, { title: `Comprobante por revisar: ${number}`, body: money(order.total, order.currency), href: `/admin/pedidos/${number}` });
  });
}

export async function reviewPayment(db: PrismaClient, admin: Actor, paymentId: string, approve: boolean, comments: string, now = new Date()): Promise<Post[]> {
  requireAdmin(admin);
  return db.$transaction(async (tx) => {
    const found = await tx.payment.findUnique({ where: { id: paymentId }, select: { orderId: true } });
    if (!found) throw new RuleError("Ese pago no existe.");
    await lockOrder(tx, found.orderId);
    const { order, ...payment } = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { include: { user: true } } } });
    if (payment.status !== "IN_REVIEW") throw new RuleError("Ese comprobante ya se revisó.");
    if (!approve && !comments) throw new RuleError("Explica qué debe corregir.", "comments");
    await tx.payment.update({ where: { id: paymentId }, data: { status: approve ? "APPROVED" : "REJECTED", comments, reviewedBy: admin.id, reviewedAt: now } });
    await audit(tx, { actorId: admin.id, action: approve ? "payment.approve" : "payment.reject", targetType: "Order", targetId: order.id, detail: { name: order.number, amount: payment.amount, comments } });
    if (approve) return settle(tx, order.id, now);
    // Tiempo para corregirlo, aunque el plazo original haya pasado mientras se revisaba.
    const expiresAt = new Date(Math.max(order.expiresAt.getTime(), now.getTime() + (await getSettings(tx)).orderHours * 3600_000));
    if (order.status === "PENDING") await tx.order.update({ where: { id: order.id }, data: { expiresAt } });
    await addNotice(tx, [order.userId], { title: `Revisa el pago del pedido ${order.number}`, body: comments, href: href(order.number) });
    return [{ to: order.user.email, subject: `No pudimos confirmar el pago del pedido ${order.number}`, text: `${comments} Puedes enviar otro comprobante desde la página del pedido.`, href: href(order.number), action: "Enviar otro comprobante" }];
  });
}

export type GatewayEvent = { provider: string; eventId: string; number: string; amount: number; currency: string; reference: string };
/** Aviso de pago de una pasarela, ya autenticado. Repetirlo no tiene efecto. */
export async function confirmGateway(db: PrismaClient, e: GatewayEvent, now = new Date()): Promise<{ result: string; posts: Post[] }> {
  return db.$transaction(async (tx) => {
    // La clave única hace esperar a un aviso simultáneo hasta que termine el primero.
    const { count } = await tx.paymentEvent.createMany({ data: { provider: e.provider, eventId: e.eventId, result: "received", payload: e }, skipDuplicates: true });
    if (!count) return { result: "duplicate", posts: [] };
    const finish = async (result: string, posts: Post[] = []) => {
      await tx.paymentEvent.update({ where: { provider_eventId: { provider: e.provider, eventId: e.eventId } }, data: { result } });
      return { result, posts };
    };
    const found = await tx.order.findUnique({ where: { number: e.number } });
    if (!found) return finish("unknown-order");
    await lockOrder(tx, found.id);
    const order = await tx.order.findUniqueOrThrow({ where: { id: found.id } });
    if (await tx.payment.count({ where: { provider: e.provider, providerRef: e.reference } })) return finish("duplicate");
    const problem = e.amount !== order.total || e.currency !== order.currency ? "mismatch" : order.status === "PAID" || order.status === "REFUNDED" ? "already-paid" : null;
    if (problem) {
      await tellAdmins(tx, { title: problem === "mismatch" ? `Pago con monto distinto: ${order.number}` : `Pago repetido: ${order.number}`, body: `Llegaron ${money(e.amount, e.currency)} por ${e.provider}, referencia ${e.reference}.`, href: `/admin/pedidos/${order.number}` });
      return finish(problem);
    }
    await tx.payment.updateMany({ where: { orderId: order.id, status: "IN_REVIEW" }, data: { status: "REJECTED", comments: "La pasarela confirmó el pago.", reviewedAt: now } });
    await tx.payment.create({ data: { orderId: order.id, provider: e.provider, providerRef: e.reference, reference: e.reference, status: "APPROVED", amount: e.amount, reviewedAt: now } });
    return finish("paid", await settle(tx, order.id, now));
  });
}

/* Reembolsos */
const itemData = { order: { include: { user: true } }, period: true, refunds: true } satisfies Prisma.OrderItemInclude;
type Item = Prisma.OrderItemGetPayload<{ include: typeof itemData }>;

/** Lo mayor entre clases completadas y tiempo visto: adelantar un video no lo oculta. */
export async function watchedPct(db: Db, userId: string, courseId: string) {
  const [lessons, watched] = await Promise.all([
    db.lesson.findMany({ where: { isVisible: true, module: { courseId } }, select: { durationSec: true, progress: { where: { userId, completedAt: { not: null } }, select: { userId: true } } } }),
    db.watchTime.aggregate({ where: { userId, courseId }, _sum: { seconds: true } }),
  ]);
  if (!lessons.length) return 0;
  const total = lessons.reduce((s, l) => s + l.durationSec, 0);
  return Math.min(100, Math.floor(100 * Math.max(lessons.filter((l) => l.progress.length).length / lessons.length, total ? (watched._sum.seconds ?? 0) / total : 0)));
}

/** Sin las compras devueltas, el certificado de un curso al que ya no se accede deja de valer. Administración puede restaurarlo. */
async function dropCertificates(tx: Tx, userId: string, where: Prisma.CertificateWhereInput, now: Date) {
  const found = await tx.certificate.findMany({ where: { ...where, userId, revokedAt: null }, select: { id: true, course: { select: { id: true, inSubscription: true } } } });
  for (const c of found) if ((await enrollmentOf(tx, userId, c.course)).standing !== "ACTIVE") await tx.certificate.update({ where: { id: c.id }, data: { revokedAt: now } });
}

/** Motivo por el que quien compró no puede pedir el reembolso, o null si puede. */
export async function refundBlock(db: Db, item: Pick<Item, "price" | "discount" | "courseId" | "refundedAt"> & { order: { status: string; paidAt: Date | null; userId: string } }, s: SalesSettings, now = new Date()) {
  if (item.order.status !== "PAID" || item.refundedAt || !item.order.paidAt) return "Este pedido no admite reembolso.";
  if (item.price === item.discount) return "No hay un monto que devolver.";
  if (now > addDays(item.order.paidAt, s.refundDays)) return `El plazo para pedirlo era de ${s.refundDays} días desde el pago.`;
  if (item.courseId && (await db.certificate.count({ where: { userId: item.order.userId, courseId: item.courseId } }))) return "Ya terminaste el curso y recibiste su certificado.";
  if (item.courseId && (await watchedPct(db, item.order.userId, item.courseId)) >= s.refundMaxPct) return `Ya avanzaste ${s.refundMaxPct} % o más del curso.`;
  return null;
}

async function lockItem(tx: Tx, itemId: string): Promise<Item> {
  const found = await tx.orderItem.findUnique({ where: { id: itemId }, select: { orderId: true } });
  if (!found) throw new RuleError("Esa compra no existe.");
  await lockOrder(tx, found.orderId);
  return tx.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: itemData });
}

export async function requestRefund(db: PrismaClient, actor: Actor, itemId: string, reason: string, now = new Date()) {
  await db.$transaction(async (tx) => {
    const item = await lockItem(tx, itemId);
    if (!isActive(actor) || item.order.userId !== actor.id) throw new RuleError("Esa compra no existe.");
    if (item.refunds.length) throw new RuleError("Ya pediste el reembolso de esta compra.");
    const block = await refundBlock(tx, item, await getSettings(tx), now);
    if (block) throw new RuleError(block);
    await tx.refund.create({ data: { itemId, amount: item.price - item.discount, reason } });
    await tellAdmins(tx, { title: `Reembolso solicitado: ${item.order.number}`, body: reason, href: `/admin/pedidos/${item.order.number}` });
  });
}

async function doRefund(tx: Tx, item: Item, now: Date) {
  if (item.order.status !== "PAID" || item.refundedAt) throw new RuleError("Esa compra ya no se puede reembolsar.");
  const userId = item.order.userId;
  if (item.period) {
    await lockUser(tx, userId);
    const later = await tx.subscriptionPeriod.count({ where: { subscriptionId: item.period.subscriptionId, refundedAt: null, start: { gte: item.period.end } } });
    if (later) throw new RuleError("Hay un período pagado después de este. Reembolsa primero el más reciente.");
    await tx.subscriptionPeriod.update({ where: { id: item.period.id }, data: { refundedAt: now } });
    // Termina ya, o al acabar el período anterior si el reembolsado aún no empezaba.
    await tx.subscription.update({ where: { id: item.period.subscriptionId }, data: { currentPeriodEnd: item.period.start > now ? item.period.start : now, cancelledAt: now } });
  }
  await tx.orderItem.update({ where: { id: item.id }, data: { refundedAt: now } });
  if (!(await tx.orderItem.count({ where: { orderId: item.orderId, refundedAt: null } }))) await tx.order.update({ where: { id: item.orderId }, data: { status: "REFUNDED" } });
  if (item.courseId) {
    const other = await tx.orderItem.count({ where: { courseId: item.courseId, refundedAt: null, order: { userId, status: "PAID" } } });
    // Sin compra, el acceso pasa a depender de la suscripción; el avance se conserva.
    if (!other) await tx.enrollment.updateMany({ where: { userId, courseId: item.courseId, source: "PURCHASE" }, data: { source: "SUBSCRIPTION" } });
  }
  if (item.courseId) await dropCertificates(tx, userId, { courseId: item.courseId }, now);
  if (item.period) await dropCertificates(tx, userId, { issuedAt: { gte: item.period.start } }, now);
  // Una suscripción pudo dejar varios asientos por persona: se revierte la suma.
  const entries = await tx.ledgerEntry.findMany({ where: { itemId: item.id, type: { in: ["SALE", "SUBSCRIPTION"] } }, orderBy: { availableAt: "asc" } });
  const sales = [...Map.groupBy(entries, (e) => e.userId)].map(([userId, own]) => ({ ...own[0]!, userId, amount: own.reduce((s, e) => s + e.amount, 0) }));
  await tx.ledgerEntry.createMany({ data: sales.map((s) => ({ userId: s.userId, type: "REFUND" as const, amount: -s.amount, currency: s.currency, itemId: item.id, availableAt: s.availableAt, createdAt: now })) });
  for (const s of sales) await addNotice(tx, [s.userId], { title: `Se reembolsó una venta de “${item.title}”`, body: `Se descuentan ${money(s.amount, s.currency)}.`, href: "/instructor/ganancias" });
}

/** Aprueba o rechaza una solicitud. El dinero se devuelve a mano; aquí queda la referencia. */
export async function decideRefund(db: PrismaClient, admin: Actor, refundId: string, approve: boolean, comments: string, now = new Date()): Promise<Post[]> {
  requireAdmin(admin);
  return db.$transaction(async (tx) => {
    const found = await tx.refund.findUnique({ where: { id: refundId } });
    if (!found) throw new RuleError("Esa solicitud no existe.");
    const item = await lockItem(tx, found.itemId);
    if (item.refunds.find((r) => r.id === refundId)?.status !== "REQUESTED") throw new RuleError("Esa solicitud ya se resolvió.");
    return closeRefund(tx, admin, item, refundId, approve, comments, now);
  });
}
/** Reembolso decidido por administración, sin solicitud ni límite de plazo. */
export async function refundItem(db: PrismaClient, admin: Actor, itemId: string, reason: string, comments: string, now = new Date()): Promise<Post[]> {
  requireAdmin(admin);
  return db.$transaction(async (tx) => {
    const item = await lockItem(tx, itemId);
    if (item.refunds.some((r) => r.status !== "REJECTED")) throw new RuleError("Esta compra ya tiene un reembolso.");
    const { id } = await tx.refund.create({ data: { itemId, amount: item.price - item.discount, reason } });
    return closeRefund(tx, admin, item, id, true, comments, now);
  });
}
async function closeRefund(tx: Tx, admin: Actor, item: Item, refundId: string, approve: boolean, comments: string, now: Date): Promise<Post[]> {
  if (!comments) throw new RuleError(approve ? "Escribe la referencia de la devolución." : "Explica por qué no corresponde.", "comments");
  if (approve) await doRefund(tx, item, now);
  const { amount } = await tx.refund.update({ where: { id: refundId }, data: { status: approve ? "DONE" : "REJECTED", comments, processedBy: admin.id, processedAt: now } });
  const number = item.order.number;
  await audit(tx, { actorId: admin.id, action: approve ? "refund.approve" : "refund.reject", targetType: "Order", targetId: item.orderId, detail: { name: number, item: item.title, amount, comments } });
  const title = approve ? `Reembolso hecho: ${number}` : `No corresponde el reembolso: ${number}`;
  const text = approve ? `Devolvimos ${money(amount, item.order.currency)} por “${item.title}”. Referencia: ${comments}` : comments;
  await addNotice(tx, [item.order.userId], { title, body: text, href: href(number) });
  return [{ to: item.order.user.email, subject: title, text, href: href(number), action: "Ver pedido" }];
}

/* Suscripción */
export async function setSubscriptionCancelled(db: PrismaClient, actor: Actor, cancelled: boolean) {
  const { count } = await db.subscription.updateMany({ where: { userId: actor.id, currentPeriodEnd: { gt: new Date() }, cancelledAt: cancelled ? null : { not: null } }, data: { cancelledAt: cancelled ? new Date() : null } });
  if (!count) throw new RuleError(cancelled ? "No tienes una suscripción que cancelar." : "Tu suscripción ya terminó. Elige un plan para volver.");
}

/** Recordatorio tres días antes y aviso al terminar, una vez por período. Se puede repetir sin riesgo. */
export async function remindSubscribers(db: PrismaClient, now = new Date()): Promise<Post[]> {
  const { graceDays } = await getSettings(db);
  const posts: Post[] = [];
  const due = await db.subscription.findMany({ where: { user: { status: "ACTIVE" }, currentPeriodEnd: { gt: addDays(now, -graceDays - 30), lt: addDays(now, 3) } }, include: { user: true } });
  for (const s of due) {
    const state = subscriptionState(s, graceDays, now), end = s.currentPeriodEnd;
    const kind = state === "ENDED" ? "endedFor" : state === "CANCELLED" ? null : "remindedFor";
    if (!kind || s[kind]?.getTime() === end.getTime()) continue;
    const { count } = await db.subscription.updateMany({ where: { id: s.id, currentPeriodEnd: end, OR: [{ [kind]: null }, { [kind]: { not: end } }] }, data: { [kind]: end } });
    if (!count) continue;
    const [subject, text] = kind === "endedFor" ? ["Tu suscripción terminó", "Tu avance y tus certificados siguen guardados. Renueva cuando quieras y continúa donde quedaste."] : ["Tu suscripción está por terminar", "Renueva para seguir estudiando sin interrupciones. Si pagas antes, el período nuevo empieza cuando termina el actual."];
    await addNotice(db, [s.userId], { title: subject, body: text, href: "/planes" });
    posts.push({ to: s.user.email, subject, text, href: "/planes", action: "Renovar" });
  }
  return posts;
}

/* Administración */
export async function savePlan(db: PrismaClient, admin: Actor, id: string | null, input: { name: string; description: string; months: number; price: number; active: boolean }) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    const plan = id ? await tx.plan.update({ where: { id }, data: input }) : await tx.plan.create({ data: input });
    await audit(tx, { actorId: admin.id, action: id ? "plan.update" : "plan.create", targetType: "Plan", targetId: plan.id, detail: input });
  });
}

export type CouponInput = { code: string; type: "PERCENT" | "AMOUNT"; value: number; startsAt: Date | null; endsAt: Date | null; maxUses: number | null; perUser: number; courseIds: string[]; forPlans: boolean };
export async function createCoupon(db: PrismaClient, admin: Actor, input: CouponInput) {
  requireAdmin(admin);
  const code = normalizeCoupon(input.code);
  if (input.startsAt && input.endsAt && input.endsAt <= input.startsAt) throw new RuleError("Debe terminar después de empezar.", "endsAt");
  await db.$transaction(async (tx) => {
    if (await tx.coupon.findUnique({ where: { code } })) throw new RuleError("Ya existe un cupón con ese código.", "code");
    const c = await tx.coupon.create({ data: { ...input, code } });
    await audit(tx, { actorId: admin.id, action: "coupon.create", targetType: "Coupon", targetId: c.id, detail: { name: code, type: input.type, value: input.value } });
  });
}
export async function setCouponActive(db: PrismaClient, admin: Actor, id: string, active: boolean) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    const c = await tx.coupon.update({ where: { id }, data: { active } });
    await audit(tx, { actorId: admin.id, action: active ? "coupon.resume" : "coupon.pause", targetType: "Coupon", targetId: id, detail: { name: c.code } });
  });
}

const saveSettings = async (tx: Tx, admin: Actor, change: Partial<SalesSettings>) => {
  await tx.setting.createMany({ data: { key: "sales", value: {} }, skipDuplicates: true });
  await tx.$queryRaw`SELECT 1 FROM "Setting" WHERE "key" = 'sales' FOR UPDATE`;
  const before = await getSettings(tx);
  await tx.setting.update({ where: { key: "sales" }, data: { value: salesSettings.parse({ ...before, ...change }) } });
  const changed = Object.entries(change).filter(([k, v]) => before[k as keyof SalesSettings] !== v);
  if (changed.length) await audit(tx, { actorId: admin.id, action: "settings.sales", targetType: "Setting", targetId: "sales", detail: { name: "Cobros", changes: Object.fromEntries(changed.map(([k, v]) => [k, { before: before[k as keyof SalesSettings], after: v }])) } });
};
export async function updateSettings(db: PrismaClient, admin: Actor, change: Omit<SalesSettings, "qrId">) {
  requireAdmin(admin);
  await db.$transaction((tx) => saveSettings(tx, admin, change));
}
/** Los QR anteriores se conservan: la auditoría permite saber cuál estaba vigente en cada pago. */
export async function setPaymentQr(db: PrismaClient, admin: Actor, file: { id: string; mime: string; size: number; hash: string } | null) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    if (file) await tx.upload.create({ data: { ...file, ownerId: admin.id, kind: "PAYMENT_QR" } });
    await saveSettings(tx, admin, { qrId: file?.id ?? null });
  });
}
