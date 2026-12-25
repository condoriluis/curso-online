import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/modules/auth/policy";
import { RuleError } from "@/modules/authoring/service";
import { enrollmentOf } from "@/modules/learning/access";
import { enrollFree, revokeEnrollment, setLessonDone } from "@/modules/learning/service";
import { addDays, addMonths, applyCoupon, earnings, subscriptionState, totals } from "@/modules/sales/rules";
import * as S from "@/modules/sales/schemas";
import * as s from "@/modules/sales/service";

const url = process.env.TEST_DATABASE_URL;
if (!url || url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL debe ser una base exclusiva para pruebas.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
// Los asientos no se pueden borrar fila por fila: aquí se vacía todo de una vez.
const wipe = () => db.$executeRawUnsafe('TRUNCATE "User", "Category", "Setting", "Plan", "Coupon", "PaymentEvent", "AuditLog" CASCADE');

let owner: Actor, partner: Actor, buyer: Actor, other: Actor, admin: Actor, a: string, b: string, plan: string;
async function person(name: string, extra: Partial<Actor> = {}): Promise<Actor> {
  const u = await db.user.create({ data: { name, email: `${name}@example.com`, emailVerified: true, role: extra.role ?? "USER" } });
  return { id: u.id, role: "USER", status: "ACTIVE", twoFactorEnabled: true, isInstructor: false, ...extra };
}
const file = () => ({ id: crypto.randomUUID(), mime: "image/webp", size: 10, hash: crypto.randomUUID() });
let operation = 1000;
const op = () => String(operation++);
const total = async (who: Actor, want: { planId?: string; code?: string } = {}) => (await s.quote(db, who, { planId: want.planId ?? null, code: want.code ?? "" })).total;
async function buy(who: Actor, want: { planId?: string; code?: string; courses?: string[] }, now?: Date) {
  for (const c of want.courses ?? []) await s.addToCart(db, who, c);
  const base = { planId: want.planId ?? null, code: want.code ?? "" };
  const { number } = await s.createOrder(db, who, { ...base, expectedTotal: await total(who, base as { code: string }), billingName: "", billingTaxId: "" }, now);
  return db.order.findUniqueOrThrow({ where: { number }, include: { items: { orderBy: { price: "desc" } } } });
}
async function pay(who: Actor, number: string, now?: Date) {
  await s.submitReceipt(db, who, number, op(), file());
  const p = await db.payment.findFirstOrThrow({ where: { order: { number }, status: "IN_REVIEW" } });
  return s.reviewPayment(db, admin, p.id, true, "", now);
}
const balance = async (who: Actor) => (await db.ledgerEntry.aggregate({ where: { userId: who.id }, _sum: { amount: true } }))._sum.amount ?? 0;
const standing = async (who: Actor, id: string) => (await enrollmentOf(db, who.id, await db.course.findUniqueOrThrow({ where: { id } }))).standing;

beforeEach(async () => {
  await wipe();
  [owner, partner, buyer, other, admin] = [await person("titular", { isInstructor: true }), await person("socia", { isInstructor: true }), await person("compra"), await person("ajena"), await person("admin", { role: "ADMIN" })];
  const { id: categoryId } = await db.category.create({ data: { name: "Datos", slug: "datos" } });
  const course = (slug: string, price: number) => db.course.create({ data: {
    slug, title: slug, subtitle: "", description: "", level: "BEGINNER", price, status: "PUBLISHED", publishedAt: new Date(), categoryId,
    instructors: { create: [{ userId: owner.id, isOwner: true, sharePct: 67 }, { userId: partner.id, sharePct: 33 }] },
    modules: { create: { title: "M", position: 0, lessons: { create: Array.from({ length: 4 }, (_, i) => ({ title: `L${i}`, type: "TEXT" as const, content: "x", durationSec: 60, position: i })) } } },
  } });
  [a, b] = [(await course("curso-a", 10001)).id, (await course("curso-b", 5000)).id];
  plan = (await db.plan.create({ data: { name: "Mensual", months: 1, price: 9900 } })).id;
  await db.setting.create({ data: { key: "sales", value: { bank: "B", accountHolder: "T", accountNumber: "1" } } });
});
afterAll(async () => { await wipe(); await db.$disconnect(); });

describe("cálculos", () => {
  const line = (id: string, price: number) => ({ courseId: id, planId: null, title: id, price, discount: 0 });
  it("el descuento repartido suma exacto y solo toca lo que cubre", () => {
    const three = [line("a", 3333), line("b", 3333), line("c", 3334)];
    expect(totals(applyCoupon(three, { type: "AMOUNT", value: 1000, courseIds: [], forPlans: false })).discount).toBe(1000);
    expect(totals(applyCoupon(three, { type: "PERCENT", value: 33, courseIds: [], forPlans: false }))).toEqual({ subtotal: 10000, discount: 3300, total: 6700 });
    expect(applyCoupon(three, { type: "AMOUNT", value: 99999, courseIds: ["b"], forPlans: false }).map((l) => l.discount)).toEqual([0, 3333, 0]);
    expect(applyCoupon([{ ...line("x", 500), courseId: null as never, planId: "p" as never }], { type: "PERCENT", value: 50, courseIds: [], forPlans: false })[0]!.discount).toBe(0);
  });
  it("el reparto no pierde centavos y el resto va al titular", () => {
    const r = earnings(10001, 30, [{ userId: "t", pct: 67 }, { userId: "s", pct: 33 }]);
    expect(r).toEqual([{ userId: "t", amount: 4690 }, { userId: "s", amount: 2310 }]);
    expect(earnings(0, 30, [{ userId: "t", pct: 100 }])).toEqual([]);
  });
  it("los meses respetan el calendario", () => {
    expect(addMonths(new Date("2027-01-31T10:00:00Z"), 1).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(addMonths(new Date("2027-12-15T10:00:00Z"), 12).toISOString()).toBe("2028-12-15T10:00:00.000Z");
  });
  it("cancelar quita la gracia, no lo ya pagado", () => {
    const end = new Date("2027-01-10"), at = (n: number) => addDays(end, n);
    expect([-1, 1, 4].map((n) => subscriptionState({ currentPeriodEnd: end, cancelledAt: null }, 3, at(n)))).toEqual(["ACTIVE", "GRACE", "ENDED"]);
    expect([-1, 1].map((n) => subscriptionState({ currentPeriodEnd: end, cancelledAt: end }, 3, at(n)))).toEqual(["CANCELLED", "ENDED"]);
  });
  it("valida montos y fechas en hora de Bolivia", () => {
    const base = { code: "X10", type: "PERCENT", value: "10", startsAt: "2027-01-01", endsAt: "", maxUses: "", perUser: "1", courseIds: [], forPlans: false };
    expect(S.coupon.parse(base)).toMatchObject({ value: 10, startsAt: new Date("2027-01-01T04:00:00Z"), endsAt: null, maxUses: null });
    expect(S.coupon.safeParse({ ...base, value: "101" }).success).toBe(false);
    expect(S.coupon.parse({ ...base, type: "AMOUNT", value: "15,50" }).value).toBe(1550);
  });
});

describe("comprar", () => {
  it("nadie obtiene acceso antes de que se confirme el pago, y una sola vez", async () => {
    const o = await buy(buyer, { courses: [a, b] });
    expect(await standing(buyer, a)).toBeNull();
    await s.submitReceipt(db, buyer, o.number, "1234", file());
    expect(await standing(buyer, a)).toBeNull();
    const p = await db.payment.findFirstOrThrow();
    const r = await Promise.allSettled([1, 2, 3].map(() => s.reviewPayment(db, admin, p.id, true, "")));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect([await standing(buyer, a), await standing(buyer, b)]).toEqual(["ACTIVE", "ACTIVE"]);
    expect([await balance(owner), await balance(partner)]).toEqual([4690 + 2345, 2310 + 1155]);
    await expect(s.addToCart(db, buyer, a)).rejects.toThrow(/Ya tienes/);
  });
  it("copia precio, comisión y reparto: cambiarlos después no altera la venta", async () => {
    const o = await buy(buyer, { courses: [a] });
    await db.course.update({ where: { id: a }, data: { price: 99900 } });
    await s.updateSettings(db, admin, { bank: "B", accountHolder: "T", accountNumber: "1", accountTaxId: "", instructions: "", orderHours: 48, commissionPct: 90, refundDays: 7, refundMaxPct: 20, payoutMin: 350, sellCourses: true, graceDays: 3 });
    await pay(buyer, o.number);
    expect(await balance(owner)).toBe(4690);
  });
  it("si el precio cambia antes de confirmar, avisa y no crea el pedido", async () => {
    await s.addToCart(db, buyer, a);
    await db.course.update({ where: { id: a }, data: { price: 20000 } });
    await expect(s.createOrder(db, buyer, { planId: null, code: "", expectedTotal: 10001, billingName: "", billingTaxId: "" })).rejects.toThrow(/total cambió a Bs 200/);
    expect(await db.order.count()).toBe(0);
  });
  it("un doble clic crea un solo pedido", async () => {
    await s.addToCart(db, buyer, a);
    const input = { planId: null, code: "", expectedTotal: 10001, billingName: "", billingTaxId: "" };
    const r = await Promise.allSettled([s.createOrder(db, buyer, input), s.createOrder(db, buyer, input)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const plans = await Promise.allSettled([1, 2].map(() => s.createOrder(db, buyer, { ...input, planId: plan, expectedTotal: 9900 })));
    expect(plans.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });
  it("sin medio de cobro no se vende; lo propio, gratuito o retirado tampoco", async () => {
    await expect(s.addToCart(db, owner, a)).rejects.toThrow(/Enseñas/);
    await db.course.update({ where: { id: b }, data: { price: 0 } });
    await expect(s.addToCart(db, buyer, b)).rejects.toThrow(/gratuito/);
    await enrollFree(db, buyer, b);
    await revokeEnrollment(db, admin, (await db.enrollment.findFirstOrThrow()).id);
    await db.course.update({ where: { id: b }, data: { price: 100 } });
    await expect(s.addToCart(db, buyer, b)).rejects.toThrow(/retiró/);
    await db.setting.deleteMany();
    await expect(buy(buyer, { courses: [a] })).rejects.toThrow(/medio de pago/);
  });
  it("vence sin pago, no mientras se revisa, y un pago tardío se acredita", async () => {
    const past = addDays(new Date(), -5);
    const o = await buy(buyer, { courses: [a] }, past);
    await s.expireOrders(db);
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("EXPIRED");
    await s.submitReceipt(db, buyer, o.number, op(), file());
    await expect(s.submitReceipt(db, buyer, o.number, op(), file())).rejects.toThrow(/Ya recibimos/);
    await s.reviewPayment(db, admin, (await db.payment.findFirstOrThrow()).id, true, "");
    expect(await standing(buyer, a)).toBe("ACTIVE");
    const second = await buy(buyer, { courses: [b] }, addDays(new Date(), -1));
    await s.submitReceipt(db, buyer, second.number, op(), file());
    await s.expireOrders(db, addDays(new Date(), 9));
    expect((await db.order.findUniqueOrThrow({ where: { id: second.id } })).status).toBe("PENDING");
    await expect(s.cancelOrder(db, buyer, second.number)).rejects.toThrow(/revisando/);
  });
  it("un comprobante rechazado exige motivo y permite enviar otro", async () => {
    const o = await buy(buyer, { courses: [a] });
    await s.submitReceipt(db, buyer, o.number, op(), file());
    const p = await db.payment.findFirstOrThrow();
    await expect(s.reviewPayment(db, admin, p.id, false, "")).rejects.toThrow(/corregir/);
    expect(await s.reviewPayment(db, admin, p.id, false, "Monto ilegible")).toMatchObject([{ to: "compra@example.com" }]);
    expect(await standing(buyer, a)).toBeNull();
    await pay(buyer, o.number);
    expect(await standing(buyer, a)).toBe("ACTIVE");
  });
  it("nadie actúa sobre pedidos ajenos ni aprueba sin ser administrador con dos pasos", async () => {
    const o = await buy(buyer, { courses: [a] });
    await s.submitReceipt(db, buyer, o.number, op(), file());
    const p = await db.payment.findFirstOrThrow(), weak = { ...admin, twoFactorEnabled: false };
    const tries = [
      s.cancelOrder(db, other, o.number), s.submitReceipt(db, other, o.number, op(), file()), s.requestRefund(db, other, o.items[0]!.id, "quiero"),
      ...[other, buyer, owner, weak].flatMap((u) => [s.reviewPayment(db, u, p.id, true, ""), s.refundItem(db, u, o.items[0]!.id, "m", "r"), s.decideRefund(db, u, "x", true, "r"), s.savePlan(db, u, plan, { name: "x", description: "", months: 1, price: 1, active: true }), s.setCouponActive(db, u, "x", true), s.setPaymentQr(db, u, file()), s.updateSettings(db, u, {} as never)]),
    ];
    for (const r of await Promise.allSettled(tries)) expect(r).toMatchObject({ status: "rejected", reason: expect.any(RuleError) });
    expect(await db.upload.count()).toBe(1);
  });
  it("la base impide modificar o borrar un asiento", async () => {
    await pay(buyer, (await buy(buyer, { courses: [a] })).number);
    await expect(db.ledgerEntry.updateMany({ data: { amount: 1 } })).rejects.toThrow();
    await expect(db.ledgerEntry.deleteMany()).rejects.toThrow();
  });
});

describe("cupones", () => {
  const coupon = (extra: object = {}) => s.createCoupon(db, admin, { code: "uno", type: "PERCENT", value: 50, startsAt: null, endsAt: null, maxUses: 1, perUser: 1, courseIds: [], forPlans: false, ...extra });
  it("el último uso no se vende dos veces y se libera al cancelar", async () => {
    await coupon();
    await s.addToCart(db, buyer, a); await s.addToCart(db, other, a);
    const input = { planId: null, code: "UNO", expectedTotal: 5000, billingName: "", billingTaxId: "" };
    const r = await Promise.allSettled([s.createOrder(db, buyer, input), s.createOrder(db, other, input)]);
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    const o = await db.order.findFirstOrThrow(), [winner, loser] = o.userId === buyer.id ? [buyer, other] : [other, buyer];
    await s.cancelOrder(db, winner!, o.number);
    expect(await total(loser!, { code: "uno" })).toBe(5000);
  });
  it("rechaza vencido, pausado, ya usado o que no corresponde", async () => {
    await coupon({ courseIds: [b], maxUses: null });
    await s.addToCart(db, buyer, a);
    await expect(total(buyer, { code: "uno" })).rejects.toThrow(/estos cursos/);
    await expect(total(buyer, { code: "uno", planId: plan })).rejects.toThrow(/suscripciones/);
    await expect(total(buyer, { code: "nada" })).rejects.toThrow(/no existe/);
    await db.coupon.updateMany({ data: { courseIds: [], endsAt: addDays(new Date(), -1) } });
    await expect(total(buyer, { code: "uno" })).rejects.toThrow(/venció/);
    await db.coupon.updateMany({ data: { endsAt: null } });
    await buy(buyer, { code: "uno" });
    await s.addToCart(db, buyer, b);
    await expect(total(buyer, { code: "uno" })).rejects.toThrow(/Ya usaste/);
  });
  it("un pedido vencido no sirve para repetir el cupón ni para conservar un precio viejo", async () => {
    await coupon({ maxUses: null });
    const first = await buy(buyer, { courses: [a], code: "uno" }, addDays(new Date(), -5));
    await s.expireOrders(db);
    const second = await buy(buyer, { courses: [b], code: "uno" });
    await expect(s.submitReceipt(db, buyer, first.number, op(), file())).rejects.toThrow(/cupón ya se usó/);
    await s.cancelOrder(db, buyer, second.number);
    await expect(s.submitReceipt(db, buyer, first.number, op(), file(), addDays(new Date(), 30))).rejects.toThrow(/hace demasiado/);
    // Con el cupón libre se acepta, y desde ese momento vuelve a contar como usado.
    await s.submitReceipt(db, buyer, first.number, op(), file());
    await s.addToCart(db, buyer, b);
    await expect(total(buyer, { code: "uno" })).rejects.toThrow(/Ya usaste/);
  });
  it("con 100 % da acceso sin pago ni ganancia", async () => {
    await coupon({ value: 100 });
    await buy(buyer, { courses: [a], code: "uno" });
    expect([await standing(buyer, a), await balance(owner)]).toEqual(["ACTIVE", 0]);
  });
});

describe("avisos de la pasarela", () => {
  const event = (number: string, extra: object = {}) => ({ provider: "pasarela", eventId: "e1", number, amount: 10001, currency: "BOB", reference: "r1", ...extra });
  it("repetido o simultáneo, inscribe y paga una sola vez", async () => {
    const o = await buy(buyer, { courses: [a] });
    const r = await Promise.all([1, 2, 3].map(() => s.confirmGateway(db, event(o.number))));
    expect(r.map((x) => x.result).sort()).toEqual(["duplicate", "duplicate", "paid"]);
    expect((await s.confirmGateway(db, event(o.number, { eventId: "e2" }))).result).toBe("duplicate");
    expect((await s.confirmGateway(db, event(o.number, { eventId: "e3", reference: "r2" }))).result).toBe("already-paid");
    expect([await balance(owner), await db.enrollment.count(), await db.payment.count()]).toEqual([4690, 1, 1]);
  });
  it("monto o moneda distintos no dan acceso y avisan a administración", async () => {
    const o = await buy(buyer, { courses: [a] });
    expect((await s.confirmGateway(db, event(o.number, { amount: 1 }))).result).toBe("mismatch");
    expect((await s.confirmGateway(db, event(o.number, { eventId: "e2", currency: "USD" }))).result).toBe("mismatch");
    expect((await s.confirmGateway(db, event("P-NADA", { eventId: "e3" }))).result).toBe("unknown-order");
    expect(await standing(buyer, a)).toBeNull();
    expect(await db.notification.count({ where: { userId: admin.id } })).toBe(2);
  });
});

describe("reembolsos", () => {
  it("retira el acceso, revierte la ganancia y conserva el avance", async () => {
    const o = await buy(buyer, { courses: [a, b] });
    await pay(buyer, o.number);
    const item = o.items[0]!;
    await s.requestRefund(db, buyer, item.id, "No era lo que buscaba");
    await expect(s.requestRefund(db, buyer, item.id, "Otra vez")).rejects.toThrow(/Ya pediste/);
    const { id } = await db.refund.findFirstOrThrow();
    await expect(s.decideRefund(db, admin, id, true, "")).rejects.toThrow(/referencia/);
    const r = await Promise.allSettled([s.decideRefund(db, admin, id, true, "T-1"), s.decideRefund(db, admin, id, true, "T-1")]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect([await standing(buyer, a), await standing(buyer, b)]).toEqual(["LAPSED", "ACTIVE"]);
    expect([await balance(owner), await balance(partner)]).toEqual([2345, 1155]);
    expect((await db.order.findFirstOrThrow()).status).toBe("PAID");
    await s.refundItem(db, admin, o.items[1]!.id, "Error", "T-2");
    expect([await balance(owner), (await db.order.findFirstOrThrow()).status]).toEqual([0, "REFUNDED"]);
    // Puede volver a comprarlo.
    await pay(buyer, (await buy(buyer, { courses: [a] })).number);
    expect(await standing(buyer, a)).toBe("ACTIVE");
  });
  it("respeta el plazo y el avance máximo", async () => {
    const o = await buy(buyer, { courses: [a, b] });
    await pay(buyer, o.number);
    await expect(s.requestRefund(db, buyer, o.items[0]!.id, "Tarde", addDays(new Date(), 8))).rejects.toThrow(/7 días/);
    const lesson = await db.lesson.findFirstOrThrow({ where: { module: { courseId: a } } });
    await setLessonDone(db, buyer, lesson.id, true);
    await expect(s.requestRefund(db, buyer, o.items[0]!.id, "Avancé")).rejects.toThrow(/20 %/);
  });
});

describe("suscripción", () => {
  const start = () => enrollFree(db, buyer, a);
  it("abre los cursos incluidos solo mientras está vigente", async () => {
    await expect(start()).rejects.toThrow(/de pago/);
    await pay(buyer, (await buy(buyer, { planId: plan })).number);
    await start();
    expect(await standing(buyer, a)).toBe("ACTIVE");
    const lesson = await db.lesson.findFirstOrThrow({ where: { module: { courseId: a } } });
    await setLessonDone(db, buyer, lesson.id, true);
    await db.course.update({ where: { id: a }, data: { inSubscription: false } });
    expect(await standing(buyer, a)).toBe("LAPSED");
    await db.course.update({ where: { id: a }, data: { inSubscription: true } });
    await db.subscription.updateMany({ data: { currentPeriodEnd: addDays(new Date(), -2) } });
    expect(await standing(buyer, a)).toBe("ACTIVE");
    await db.subscription.updateMany({ data: { currentPeriodEnd: addDays(new Date(), -4) } });
    expect(await standing(buyer, a)).toBe("LAPSED");
    await expect(setLessonDone(db, buyer, lesson.id, false)).rejects.toThrow(/acceso/);
    expect(await db.lessonProgress.count({ where: { completedAt: { not: null } } })).toBe(1);
    // Lo comprado no depende de la suscripción.
    await pay(buyer, (await buy(buyer, { courses: [a] })).number);
    expect(await standing(buyer, a)).toBe("ACTIVE");
  });
  it("renovar antes suma al final; reembolsar el último período vuelve al anterior", async () => {
    const now = new Date("2027-03-10T12:00:00Z");
    const first = await buy(buyer, { planId: plan }, now);
    await pay(buyer, first.number, now);
    const second = await buy(buyer, { planId: plan }, now);
    await pay(buyer, second.number, addDays(now, 5));
    const end = async () => (await db.subscription.findFirstOrThrow()).currentPeriodEnd.toISOString().slice(0, 10);
    expect(await end()).toBe("2027-05-10");
    await expect(s.refundItem(db, admin, first.items[0]!.id, "Pide", "T-1", addDays(now, 6))).rejects.toThrow(/más reciente/);
    await s.refundItem(db, admin, second.items[0]!.id, "Pide", "T-1", addDays(now, 6));
    expect(await end()).toBe("2027-04-10");
    await s.refundItem(db, admin, first.items[0]!.id, "Pide", "T-2", addDays(now, 7));
    expect(await end()).toBe("2027-03-17");
    expect(await balance(owner)).toBe(0);
  });
  it("cancelar conserva el período; cada recordatorio sale una vez", async () => {
    await expect(s.setSubscriptionCancelled(db, buyer, true)).rejects.toThrow(/No tienes/);
    await pay(buyer, (await buy(buyer, { planId: plan })).number);
    const end = (await db.subscription.findFirstOrThrow()).currentPeriodEnd, at = (n: number) => addDays(end, n);
    expect(await s.remindSubscribers(db, at(-5))).toHaveLength(0);
    expect((await Promise.all([s.remindSubscribers(db, at(-2)), s.remindSubscribers(db, at(-2))])).flat()).toHaveLength(1);
    expect((await s.remindSubscribers(db, at(4))).map((p) => p.subject)).toEqual(["Tu suscripción terminó"]);
    expect(await s.remindSubscribers(db, at(5))).toHaveLength(0);
    await s.setSubscriptionCancelled(db, buyer, true);
    await enrollFree(db, buyer, a);
    expect(await standing(buyer, a)).toBe("ACTIVE");
  });
});

describe("abusos", () => {
  it("el comprobante exige número de operación y lo guarda sin separadores", async () => {
    const o = await buy(buyer, { courses: [a] });
    for (const bad of ["", " - ", "12-3"]) await expect(s.submitReceipt(db, buyer, o.number, bad, file())).rejects.toThrow(/número de operación/);
    await s.submitReceipt(db, buyer, o.number, " op-123 456 ", file());
    expect((await db.payment.findFirstOrThrow()).reference).toBe("OP123456");
  });
  const finish = async (course: string) => { for (const l of await db.lesson.findMany({ where: { module: { courseId: course } } })) await setLessonDone(db, buyer, l.id, true); };
  it("desmarcar las clases no permite pedir el reembolso con el certificado emitido", async () => {
    const o = await buy(buyer, { courses: [a] });
    await pay(buyer, o.number);
    await finish(a);
    for (const l of await db.lesson.findMany({ where: { module: { courseId: a } } })) await setLessonDone(db, buyer, l.id, false);
    expect(await s.watchedPct(db, buyer.id, a)).toBe(0);
    await expect(s.requestRefund(db, buyer, o.items[0]!.id, "No me gustó")).rejects.toThrow(/certificado/);
    // Administración puede devolverlo igual: el certificado deja de valer.
    await s.refundItem(db, admin, o.items[0]!.id, "Acuerdo", "Ref 1");
    expect((await db.certificate.findFirstOrThrow()).revokedAt).not.toBeNull();
  });
  it("devolver la suscripción anula lo certificado con ella y respeta lo comprado", async () => {
    await pay(buyer, (await buy(buyer, { courses: [b] })).number);
    const o = await buy(buyer, { planId: plan });
    await pay(buyer, o.number);
    await enrollFree(db, buyer, a);
    await finish(a); await finish(b);
    await s.refundItem(db, admin, o.items[0]!.id, "Pedido", "Ref 2");
    const rows = await db.certificate.findMany();
    expect(rows.find((c) => c.courseId === a)!.revokedAt).not.toBeNull();
    expect(rows.find((c) => c.courseId === b)!.revokedAt).toBeNull();
  });
});
