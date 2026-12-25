import "dotenv/config";
import { readdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { dailyDigest } from "@/modules/admin/pending";
import type { Actor } from "@/modules/auth/policy";
import { RuleError } from "@/modules/authoring/service";
import { seal, unseal } from "@/modules/crypto";
import { csv } from "@/modules/csv";
import { divide, monthShare } from "@/modules/earnings/rules";
import * as e from "@/modules/earnings/service";
import { changeThread, enrollFree, saveRating } from "@/modules/learning/service";
import { moderate, report } from "@/modules/moderation/service";
import { buckets, readRange } from "@/modules/reports/range";
import { addDays } from "@/modules/sales/rules";
import * as s from "@/modules/sales/service";
import { brandCss, contrast, palette } from "@/modules/site/color";
import { reserved, starters } from "@/modules/site/pages";
import { savePage, updateSite } from "@/modules/site/service";
import { contactForm, siteSettings } from "@/modules/site/settings";

const url = process.env.TEST_DATABASE_URL;
if (!url || url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL debe ser una base exclusiva para pruebas.");
process.env.DATABASE_URL ??= url;
process.env.APP_URL ??= "http://localhost:3000";
process.env.AUTH_SECRET ??= "solo-para-pruebas-locales-0123456789";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const wipe = () => db.$executeRawUnsafe('TRUNCATE "User", "Category", "Setting", "Plan", "Coupon", "PaymentEvent", "AuditLog", "Page" CASCADE');

const T0 = new Date("2027-01-10T15:00:00Z"), at = (days: number) => addDays(T0, days);
let owner: Actor, partner: Actor, buyer: Actor, admin: Actor, a: string, b: string, yearly: string, n = 0;
const account = { bank: "Banco", number: "123-456", holder: "Titular", taxId: "999" };

async function person(name: string, extra: Partial<Actor> = {}): Promise<Actor> {
  const u = await db.user.create({ data: { name, email: `${name}@example.com`, emailVerified: true, role: extra.role ?? "USER", ...(extra.isInstructor && { instructor: { create: { slug: name, headline: "", bio: "" } } }) } });
  return { id: u.id, role: "USER", status: "ACTIVE", twoFactorEnabled: true, isInstructor: false, ...extra };
}
/** Compra y paga en la fecha indicada. */
async function pay(want: { planId?: string; course?: string }, now: Date, who = buyer) {
  if (want.course) await s.addToCart(db, who, want.course);
  const base = { planId: want.planId ?? null, code: "" }, { total } = await s.quote(db, who, base, now);
  const { number } = await s.createOrder(db, who, { ...base, expectedTotal: total, billingName: "", billingTaxId: "" }, now);
  await s.confirmGateway(db, { provider: "p", eventId: `e${++n}`, number, amount: total, currency: "BOB", reference: `r${n}` }, now);
  return db.order.findUniqueOrThrow({ where: { number }, include: { items: true } });
}
const watch = (courseId: string, date: Date, seconds: number, who = buyer) => db.watchTime.create({ data: { userId: who.id, courseId, date: new Date(date.toISOString().slice(0, 10)), seconds } });
/** Inscripción como la que deja la suscripción, sin depender de la fecha real. */
const join = (courseId: string, who = buyer) => db.enrollment.create({ data: { userId: who.id, courseId, source: "SUBSCRIPTION" } });
const total = async (who: Actor, type?: "SUBSCRIPTION" | "REFUND") => (await db.ledgerEntry.aggregate({ where: { userId: who.id, type }, _sum: { amount: true } }))._sum.amount ?? 0;

beforeEach(async () => {
  await wipe();
  [owner, partner, buyer, admin] = [await person("titular", { isInstructor: true }), await person("socia", { isInstructor: true }), await person("compra"), await person("admin", { role: "ADMIN" })];
  const { id: categoryId } = await db.category.create({ data: { name: "Datos", slug: "datos" } });
  const course = (slug: string, price: number, team: object[]) => db.course.create({ data: {
    slug, title: slug, subtitle: "", description: "", level: "BEGINNER", price, status: "PUBLISHED", publishedAt: new Date(), categoryId, instructors: { create: team as never },
    modules: { create: { title: "M", position: 0, lessons: { create: [{ title: "V", type: "VIDEO", durationSec: 600, position: 0 }, { title: "L", type: "TEXT", content: "x", durationSec: 90_000, position: 1 }] } } },
  } });
  a = (await course("curso-a", 100_000, [{ userId: owner.id, isOwner: true, sharePct: 60 }, { userId: partner.id, sharePct: 40 }])).id;
  b = (await course("curso-b", 50_000, [{ userId: partner.id, isOwner: true, sharePct: 100 }])).id;
  yearly = (await db.plan.create({ data: { name: "Anual", months: 12, price: 100_000 } })).id;
  await db.setting.create({ data: { key: "sales", value: { bank: "B", accountHolder: "T", accountNumber: "1", payoutMin: 100 } } });
});
afterAll(async () => { await wipe(); await db.$disconnect(); });

describe("cálculos", () => {
  it("los meses y las partes suman exacto", () => {
    expect(Array.from({ length: 12 }, (_, i) => monthShare(100_000, 12, i)).reduce((x, y) => x + y)).toBe(100_000);
    expect(divide(1000, [1, 1, 1])).toEqual([333, 334, 333]);
    expect(divide(1000, [0, 5])).toEqual([0, 1000]);
    expect(divide(1000, [])).toEqual([]);
  });
  it("cifra la cuenta y detecta un dato alterado", () => {
    const sealed = seal(account);
    expect(sealed).not.toContain("123");
    expect(unseal(sealed)).toEqual(account);
    expect(unseal(`${sealed.slice(0, -4)}AAAA`)).toBeNull();
  });
  it("el CSV no ejecuta fórmulas ni rompe columnas", () => {
    expect(csv([["=1+1", 'a;"b"', -25.5, null]])).toBe('\uFEFF\'=1+1;"a;""b""";-25,5;\r\n');
  });
  it("los períodos usan la hora de Bolivia y no dejan huecos", () => {
    const r = readRange("2027-01-30", "2027-02-02");
    expect([r.from.toISOString(), r.to.toISOString(), r.unit]).toEqual(["2027-01-30T04:00:00.000Z", "2027-02-03T04:00:00.000Z", "day"]);
    expect(buckets(r)).toEqual(["2027-01-30", "2027-01-31", "2027-02-01", "2027-02-02"]);
    const year = readRange(undefined, "x", new Date("2027-03-01T02:00:00Z"));
    expect([year.first, year.last, buckets(year).length]).toEqual(["2026-03-01", "2027-02-28", 12]);
  });
  it("cualquier color de marca queda legible", () => {
    for (const c of ["#ffff00", "#000000", "#ffffff", "#ff0000", "#1d36b8", "#0b4a3a", "#7fb3ff"]) {
      const { light, dark } = palette(c);
      for (const bg of ["#ffffff", light.tint]) expect(contrast(light.action, bg), c).toBeGreaterThanOrEqual(4.5);
      for (const bg of ["#0e111a", dark.tint]) expect(contrast(dark.action, bg), c).toBeGreaterThanOrEqual(4.5);
      expect(contrast(light.action, light["on-action"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark.action, dark["on-action"])).toBeGreaterThanOrEqual(4.5);
    }
    expect(brandCss("red}</style>")).toBeNull();
  });
  it("ninguna página editable tapa una ruta del sitio", () => {
    const routes = readdirSync("src/app", { withFileTypes: true }).filter((d) => d.isDirectory() && !/^[[(]/.test(d.name)).map((d) => d.name);
    expect(routes.filter((r) => !reserved.includes(r))).toEqual([]);
    expect(Object.keys(starters).filter((r) => reserved.includes(r))).toEqual([]);
  });
});

describe("retiros", () => {
  // Venta de Bs 1000: 700 para instructores, 420 y 280.
  const ready = async () => { await pay({ course: a }, T0); await e.savePayoutAccount(db, owner, account); };
  it("solo se retira lo disponible y nunca dos veces", async () => {
    await pay({ course: a }, T0);
    await expect(e.requestPayout(db, owner, 10_000, at(8))).rejects.toThrow(/cuenta/);
    await e.savePayoutAccount(db, owner, account);
    expect(await e.balanceOf(db, owner.id, at(1))).toEqual({ available: 0, pending: 42_000, requested: 0, total: 42_000, paid: 0 });
    await expect(e.requestPayout(db, owner, 10_000, at(1))).rejects.toThrow(/Bs 0/);
    await expect(e.requestPayout(db, owner, 42_001, at(8))).rejects.toThrow(/disponibles/);
    await expect(e.requestPayout(db, owner, 9_999, at(8))).rejects.toThrow(/mínimo/);
    const r = await Promise.allSettled([1, 2, 3].map(() => e.requestPayout(db, owner, 30_000, at(8))));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await e.balanceOf(db, owner.id, at(8))).toMatchObject({ available: 12_000, requested: 30_000, total: 42_000 });
    const { id } = await db.payout.findFirstOrThrow();
    await expect(e.resolvePayout(db, admin, id, true, "T-1", at(9))).rejects.toThrow(/empieza/);
    await e.startPayout(db, admin, id, at(9));
    await expect(e.cancelPayout(db, owner, id)).rejects.toThrow(/ya no/);
    const paid = await Promise.allSettled([1, 2].map(() => e.resolvePayout(db, admin, id, true, "T-1", at(9))));
    expect(paid.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await e.balanceOf(db, owner.id, at(9))).toEqual({ available: 12_000, pending: 0, requested: 0, total: 12_000, paid: 30_000 });
    await expect(e.cancelPayout(db, owner, id)).rejects.toThrow(/ya no/);
  });
  it("rechazar o cancelar libera el monto; rechazar exige motivo", async () => {
    await ready();
    await e.requestPayout(db, owner, 20_000, at(8));
    const { id } = await db.payout.findFirstOrThrow();
    await expect(e.resolvePayout(db, admin, id, false, "")).rejects.toThrow(/motivo/);
    expect(await e.resolvePayout(db, admin, id, false, "Cuenta inválida.")).toMatchObject([{ to: "titular@example.com" }]);
    await e.requestPayout(db, owner, 42_000, at(8));
    const next = await db.payout.findFirstOrThrow({ where: { status: "REQUESTED" } });
    await expect(e.cancelPayout(db, partner, next.id)).rejects.toThrow(RuleError);
    await e.cancelPayout(db, owner, next.id);
    expect(await e.balanceOf(db, owner.id, at(8))).toMatchObject({ available: 42_000, requested: 0 });
  });
  it("un reembolso posterior bloquea el pago y, si ya se retiró, deja saldo negativo", async () => {
    const o = await pay({ course: a }, T0);
    await e.savePayoutAccount(db, owner, account); await e.savePayoutAccount(db, partner, account);
    await e.requestPayout(db, owner, 42_000, at(8)); await e.requestPayout(db, partner, 28_000, at(8));
    const mine = await db.payout.findFirstOrThrow({ where: { userId: partner.id } });
    await e.startPayout(db, admin, mine.id, at(8));
    await e.resolvePayout(db, admin, mine.id, true, "T-1", at(8));
    await s.refundItem(db, admin, o.items[0]!.id, "Pide", "D-1", at(9));
    const other = await db.payout.findFirstOrThrow({ where: { userId: owner.id } });
    await expect(e.startPayout(db, admin, other.id, at(9))).rejects.toThrow(/saldo bajó/);
    expect(await e.balanceOf(db, partner.id, at(9))).toMatchObject({ available: -28_000, total: -28_000 });
  });
  it("si ya se transfirió, se registra aunque un reembolso haya bajado el saldo", async () => {
    const o = await pay({ course: a }, T0);
    await e.savePayoutAccount(db, owner, account);
    await e.requestPayout(db, owner, 42_000, at(8));
    const { id } = await db.payout.findFirstOrThrow();
    await e.startPayout(db, admin, id, at(8));
    await s.refundItem(db, admin, o.items[0]!.id, "Pide", "D-1", at(8));
    await e.resolvePayout(db, admin, id, true, "T-1", at(8));
    expect(await e.balanceOf(db, owner.id, at(9))).toMatchObject({ total: -42_000, paid: 42_000 });
  });
  it("cambiar la cuenta avisa por correo y no la escribe en la auditoría", async () => {
    expect(await e.savePayoutAccount(db, owner, account)).toEqual([]);
    expect(await e.savePayoutAccount(db, owner, { ...account, number: "777-777" })).toMatchObject([{ to: "titular@example.com" }]);
    expect(JSON.stringify([await db.auditLog.findMany(), await db.payoutAccount.findMany()])).not.toMatch(/777-777/);
  });
  it("los ajustes quedan firmados y solo los hace administración", async () => {
    await e.adjust(db, admin, owner.id, -500, "Comisión bancaria");
    expect(await total(owner)).toBe(-500);
    await expect(db.ledgerEntry.create({ data: { userId: owner.id, type: "ADJUSTMENT", amount: 5, currency: "BOB", availableAt: T0 } })).rejects.toThrow();
    const weak = { ...admin, twoFactorEnabled: false };
    for (const u of [owner, buyer, weak]) for (const r of await Promise.allSettled([e.adjust(db, u, u.id, 100, "gratis"), e.setCommission(db, u, u.id, 0), e.resolvePayout(db, u, "x", true, "r"), e.startPayout(db, u, "x"), moderate(db, u, "RATING", "x", true), updateSite(db, u, { name: "Otro" }), savePage(db, u, { slug: "x", title: "t", body: "b", published: true }, true)])) expect(r).toMatchObject({ status: "rejected", reason: expect.any(RuleError) });
  });
});

describe("comisión propia", () => {
  it("rige para pedidos nuevos y sigue al titular", async () => {
    await s.addToCart(db, buyer, a);
    const before = await s.createOrder(db, buyer, { planId: null, code: "", expectedTotal: 100_000, billingName: "", billingTaxId: "" }, T0);
    await e.setCommission(db, admin, owner.id, 10);
    await s.confirmGateway(db, { provider: "p", eventId: "x", number: before.number, amount: 100_000, currency: "BOB", reference: "x" }, T0);
    expect(await total(owner)).toBe(42_000);
    const other = await person("otra");
    await pay({ course: a }, T0, other);
    expect([await total(owner), await total(partner)]).toEqual([42_000 + 54_000, 28_000 + 36_000]);
    await pay({ course: b }, T0, other);
    expect(await total(partner)).toBe(28_000 + 36_000 + 35_000);
  });
});

describe("reparto de suscripciones", () => {
  it("reparte cada mes según lo estudiado, una sola vez aunque corra a la vez", async () => {
    await pay({ planId: yearly }, T0);
    await join(a); await join(b);
    await watch(a, at(3), 900); await watch(b, at(20), 300);
    expect(await e.splitSubscriptions(db, at(30))).toBe(0);
    const runs = await Promise.all([1, 2, 3].map(() => e.splitSubscriptions(db, at(31))));
    expect(runs.reduce((x, y) => x + y)).toBe(1);
    // Bs 83,33 del mes: tres cuartos al curso A y un cuarto al B, menos 30 %.
    expect(await db.subscriptionSplit.findMany()).toMatchObject([{ amount: 8333, seconds: 1200 }]);
    expect([await total(owner), await total(partner)]).toEqual([2625, 1750 + 1458]);
    expect(await e.splitSubscriptions(db, at(32))).toBe(0);
  });
  it("un mes sin estudio pasa al siguiente y se pone al día si la tarea no corrió", async () => {
    await pay({ planId: yearly }, T0);
    await join(b);
    await watch(b, at(70), 60);
    expect(await e.splitSubscriptions(db, at(400))).toBe(12);
    const splits = await db.subscriptionSplit.findMany({ orderBy: { index: "asc" } });
    expect(splits.slice(0, 4).map((x) => [x.amount, x.seconds])).toEqual([[8333, 0], [16_666, 0], [25_000, 60], [8333, 0]]);
    expect(await total(partner)).toBe(17_500);
    expect(splits.at(-1)!.amount).toBe(75_000);
    expect((await db.subscriptionPeriod.findFirstOrThrow()).nextSplitAt).toBeNull();
  });
  it("no cuenta lo comprado; limita lo que vale una lectura", async () => {
    await pay({ planId: yearly }, T0);
    await pay({ course: a }, T0);
    await join(b);
    await watch(a, at(2), 5000);
    const reading = await db.lesson.findFirstOrThrow({ where: { type: "TEXT", module: { courseId: b } } });
    await db.lessonProgress.create({ data: { userId: buyer.id, lessonId: reading.id, completedAt: at(5) } });
    await e.splitSubscriptions(db, at(31));
    expect((await db.subscriptionSplit.findFirstOrThrow()).seconds).toBe(1800);
    expect([await total(owner, "SUBSCRIPTION"), await total(partner, "SUBSCRIPTION")]).toEqual([0, 5833]);
  });
  it("un reembolso revierte todo lo repartido y detiene los meses siguientes", async () => {
    const o = await pay({ planId: yearly }, T0);
    await join(a);
    await watch(a, at(3), 900); await watch(a, at(40), 900);
    await e.splitSubscriptions(db, at(62));
    expect(await total(owner, "SUBSCRIPTION")).toBeGreaterThan(0);
    await s.refundItem(db, admin, o.items[0]!.id, "Pide", "D-1", at(63));
    expect([await total(owner), await total(partner)]).toEqual([0, 0]);
    expect(await e.splitSubscriptions(db, at(400))).toBe(0);
  });
  it("respeta la comisión propia copiada al pagar", async () => {
    await e.setCommission(db, admin, partner.id, 0);
    await pay({ planId: yearly }, T0);
    await e.setCommission(db, admin, partner.id, 100);
    await join(b);
    await watch(b, at(3), 900);
    await e.splitSubscriptions(db, at(31));
    expect(await total(partner)).toBe(8333);
  });
  it("lo repartido más la comisión nunca supera lo cobrado", async () => {
    await pay({ planId: yearly }, T0); await pay({ course: b }, T0);
    await join(a);
    for (let i = 0; i < 12; i++) await watch(a, at(5 + i * 30), 100 + i);
    await e.splitSubscriptions(db, at(400));
    const shared = (await db.subscriptionSplit.aggregate({ where: { seconds: { gt: 0 } }, _sum: { amount: true } }))._sum.amount!;
    expect(shared).toBe(100_000);
    const all = (await total(owner)) + (await total(partner));
    expect(all).toBeGreaterThan(105_000 - 12);
    expect(all).toBeLessThanOrEqual(105_000);
  });
  it("si no se venden cursos sueltos, el carrito lo rechaza", async () => {
    await db.setting.update({ where: { key: "sales" }, data: { value: { bank: "B", accountHolder: "T", accountNumber: "1", sellCourses: false } } });
    await expect(s.addToCart(db, buyer, a)).rejects.toThrow(/suscripción/);
  });
});

describe("moderación y contenido", () => {
  it("un reporte avisa una vez; ocultar recalcula la valoración y cierra los reportes", async () => {
    await db.course.update({ where: { id: b }, data: { price: 0 } });
    await enrollFree(db, buyer, b);
    await saveRating(db, buyer, b, { stars: 1, comment: "Publicidad de otra cosa" });
    const { id } = await db.rating.findFirstOrThrow();
    await expect(report(db, buyer, "RATING", id, "la mía")).rejects.toThrow(/propio/);
    await report(db, owner, "RATING", id, "Es publicidad"); await report(db, partner, "RATING", id, "Es spam");
    await expect(report(db, owner, "RATING", id, "Otra vez")).rejects.toThrow(/Ya reportaste/);
    expect(await db.notification.count({ where: { userId: admin.id } })).toBe(1);
    await moderate(db, admin, "RATING", id, true);
    expect(await db.course.findUniqueOrThrow({ where: { id: b } })).toMatchObject({ ratingCount: 0, ratingAvg: 0 });
    expect(await db.report.count({ where: { status: "HIDDEN" } })).toBe(2);
    await expect(report(db, await person("nueva"), "RATING", id, "Molesta")).rejects.toThrow(/ya no existe/);
    await expect(saveRating(db, buyer, b, null)).rejects.toThrow(/ocultó la administración/);
    await moderate(db, admin, "RATING", id, false);
    expect((await db.course.findUniqueOrThrow({ where: { id: b } })).ratingCount).toBe(1);
  });
  it("no se reporta una pregunta que no se puede ver", async () => {
    const lesson = await db.lesson.findFirstOrThrow({ where: { module: { courseId: a } } });
    const { id } = await db.thread.create({ data: { lessonId: lesson.id, userId: owner.id, title: "T", body: "B" } });
    await expect(report(db, buyer, "THREAD", id, "curiosidad")).rejects.toThrow(RuleError);
  });
  it("quien enseña no vuelve a mostrar lo que ocultó administración", async () => {
    const lesson = await db.lesson.findFirstOrThrow({ where: { module: { courseId: a } } });
    const { id } = await db.thread.create({ data: { lessonId: lesson.id, userId: owner.id, title: "T", body: "B" } });
    await changeThread(db, owner, id, "hide"); await changeThread(db, owner, id, "show");
    await moderate(db, admin, "THREAD", id, true);
    await expect(changeThread(db, owner, id, "show")).rejects.toThrow(/ocultó la administración/);
    // Volver a ocultarla no le quita la marca de administración.
    await changeThread(db, owner, id, "hide");
    await expect(changeThread(db, owner, id, "show")).rejects.toThrow(/ocultó la administración/);
    await moderate(db, admin, "THREAD", id, false);
    expect(await db.thread.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "VISIBLE", hiddenByAdmin: false });
  });
  it("si se suspende al titular, el curso deja de venderse y no admite inscripciones", async () => {
    await db.user.update({ where: { id: partner.id }, data: { status: "SUSPENDED" } });
    await expect(s.addToCart(db, buyer, b)).rejects.toThrow(/a la venta/);
    await db.course.update({ where: { id: b }, data: { price: 0 } });
    await expect(enrollFree(db, buyer, b)).rejects.toThrow(/alumnos nuevos/);
    // Suspender a un coinstructor no afecta al curso del titular.
    await s.addToCart(db, buyer, a);
  });
  it("valida la marca y el contacto", async () => {
    expect(contactForm.parse({ whatsapp: "+591 700-00000" }).whatsapp).toBe("59170000000");
    expect(contactForm.safeParse({ facebook: "javascript:alert(1)" }).success).toBe(false);
    expect(siteSettings.safeParse({ color: "red" }).success).toBe(false);
    await updateSite(db, admin, { name: "Taller" });
    expect(await db.auditLog.findFirst({ where: { action: "settings.site" } })).toMatchObject({ detail: { fields: ["name"] } });
  });
  it("el resumen diario sale una vez y solo con asuntos pendientes", async () => {
    const morning = new Date("2027-01-10T13:00:00Z");
    expect(await dailyDigest(db, morning)).toEqual([]);
    await db.report.create({ data: { targetType: "RATING", targetId: "x", reporterId: buyer.id, reason: "r" } });
    expect(await dailyDigest(db, new Date("2027-01-11T11:00:00Z"))).toEqual([]);
    const next = addDays(morning, 1);
    expect((await Promise.all([dailyDigest(db, next), dailyDigest(db, next)])).flat()).toMatchObject([{ to: "admin@example.com", text: "Reportes de contenido: 1." }]);
  });
});
