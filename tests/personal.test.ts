import "dotenv/config";
import { mkdtemp, readdir, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { cleanUp } from "@/modules/admin/cleanup";
import { deleteAccount, personalData } from "@/modules/users/personal";
import { changeUser } from "@/modules/users/service";

const url = process.env.TEST_DATABASE_URL;
if (!url || url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL debe ser una base exclusiva para pruebas.");
process.env.DATABASE_URL ??= url;
process.env.APP_URL ??= "http://localhost:3000";
process.env.AUTH_SECRET ??= "solo-para-pruebas-locales-0123456789";
process.env.STORAGE_DIR = await mkdtemp(path.join(tmpdir(), "curso-limpieza-"));
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const wipe = () => db.$executeRawUnsafe('TRUNCATE "User", "Category", "Verification", "RateLimit" CASCADE');
const now = new Date(), later = (min: number) => new Date(now.getTime() + min * 60_000);
let id: string, session: string, courseId: string;

beforeEach(async () => {
  await wipe();
  ({ id } = await db.user.create({ data: { name: "Ana Prueba", email: "ana@example.com", emailVerified: true, instructor: { create: { slug: "ana-prueba", headline: "Hola", bio: "Ana Prueba enseña" } } } }));
  ({ id: session } = await db.session.create({ data: { userId: id, token: "t", expiresAt: later(600), ipAddress: "10.1.1.1" } }));
  const { id: categoryId } = await db.category.create({ data: { name: "C", slug: "c" } });
  ({ id: courseId } = await db.course.create({ data: { slug: "curso", title: "Curso", subtitle: "", description: "", level: "BEGINNER", price: 0, categoryId, status: "ARCHIVED", searchText: "curso ana prueba", instructors: { create: { userId: id, isOwner: true, sharePct: 100 } }, modules: { create: { title: "M", position: 0, lessons: { create: { title: "L", type: "TEXT", position: 0 } } } } } }));
  const lesson = await db.lesson.findFirstOrThrow();
  await db.note.create({ data: { userId: id, lessonId: lesson.id, body: "Mi nota privada" } });
  await db.certificate.create({ data: { userId: id, courseId, code: "ABC", studentName: "Ana Prueba", courseTitle: "Curso", instructors: "Otra", durationSec: 1 } });
  await db.payoutAccount.create({ data: { userId: id, details: "x" } });
  await db.order.create({ data: { userId: id, number: "P-1", subtotal: 0, total: 0, currency: "BOB", billingName: "Ana SRL", billingTaxId: "123", expiresAt: later(600) } });
});
afterAll(async () => { await wipe(); await db.$disconnect(); });

it("la descarga trae lo propio y ninguna clave", async () => {
  await db.account.create({ data: { userId: id, accountId: id, providerId: "credential", password: "hash-secreto" } });
  const text = JSON.stringify(await personalData(db, id));
  for (const s of ["ana@example.com", "Mi nota privada", "ABC", "Ana SRL"]) expect(text).toContain(s);
  expect(text).not.toMatch(/hash-secreto|"token"|"details"/);
});

it("eliminar borra a la persona y conserva la venta", async () => {
  expect(await deleteAccount(db, id, session, " ANA@example.com ", now)).toBe("ana@example.com");
  const user = await db.user.findUniqueOrThrow({ where: { id }, include: { instructor: true, sessions: true, notes: true, certificates: true, payoutAccount: true, orders: true } });
  expect(user).toMatchObject({ name: "Cuenta eliminada", status: "SUSPENDED", sessions: [], notes: [], certificates: [], payoutAccount: null, orders: [{ number: "P-1", status: "CANCELLED", billingName: "Ana SRL" }] });
  expect(JSON.stringify([user.name, user.email, user.instructor, await db.course.findMany(), await db.auditLog.findMany()])).not.toMatch(/ana.prueba|ana@/i);
  const admin = await db.user.create({ data: { name: "Admin", email: "admin@example.com", role: "ADMIN", emailVerified: true } });
  await expect(changeUser(db, admin.id, id, "reactivate")).rejects.toThrow(/ya no existe/);
  // El correo queda libre para registrarse de nuevo.
  await db.user.create({ data: { name: "Ana", email: "ana@example.com" } });
});

it("exige el correo, una sesión reciente y no dejar cuentas pendientes", async () => {
  const fail = (reason: RegExp, when = now, email = "ana@example.com") => expect(deleteAccount(db, id, session, email, when)).rejects.toThrow(reason);
  await fail(/correo/, now, "otro@example.com");
  await fail(/vuelve a ingresar/, later(31));
  await db.user.update({ where: { id }, data: { role: "ADMIN" } });
  await fail(/administrar/);
  await db.user.update({ where: { id }, data: { role: "USER" } });
  await db.course.update({ where: { id: courseId }, data: { status: "PUBLISHED" } });
  await fail(/enseñas/);
  await db.course.update({ where: { id: courseId }, data: { status: "ARCHIVED" } });
  await db.ledgerEntry.create({ data: { userId: id, type: "ADJUSTMENT", amount: 100, currency: "BOB", availableAt: now, note: "Bono" } });
  await fail(/ganancias/);
  expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ name: "Ana Prueba", deletedAt: null });
});

it("la limpieza borra solo lo vencido", async () => {
  await db.session.create({ data: { userId: id, token: "vieja", expiresAt: later(-1) } });
  await db.verification.createMany({ data: [{ identifier: "a", value: "a", expiresAt: later(-1) }, { identifier: "b", value: "b", expiresAt: later(5) }] });
  const dir = process.env.STORAGE_DIR!;
  for (const f of ["reciente-1.part", "vieja-1.part", "completo-1"]) await writeFile(path.join(dir, f), "x");
  await utimes(path.join(dir, "vieja-1.part"), later(-3000), later(-3000));
  await utimes(path.join(dir, "completo-1"), later(-3000), later(-3000));
  await cleanUp(db, now);
  expect([await db.session.count(), await db.verification.count()]).toEqual([1, 1]);
  expect((await readdir(dir)).sort()).toEqual(["completo-1", "reciente-1.part"]);
});
