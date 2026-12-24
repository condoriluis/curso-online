import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { changeUser } from "@/modules/users/service";

// Vacía las cuentas de la base de pruebas antes de cada caso.
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Define TEST_DATABASE_URL con una base exclusiva para pruebas.");
if (url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL no puede ser la base de trabajo: las pruebas la vacían.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const add = (name: string, role: "USER" | "ADMIN" = "USER", extra = {}) =>
  db.user.create({ data: { name, email: `${name}@example.com`, role, emailVerified: true, ...extra } });

beforeEach(async () => { await db.course.deleteMany(); await db.auditLog.deleteMany(); await db.user.deleteMany(); });
afterAll(() => db.$disconnect());

it("suspender cierra las sesiones y queda registrado", async () => {
  const [a, u] = [await add("a", "ADMIN"), await add("u")];
  await db.session.create({ data: { userId: u.id, token: "t", expiresAt: new Date(Date.now() + 1e6) } });
  await changeUser(db, a.id, u.id, "suspend");
  expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).status).toBe("SUSPENDED");
  expect(await db.session.count()).toBe(0);
  expect(await db.auditLog.findFirst()).toMatchObject({ actorId: a.id, action: "user.suspend", targetId: u.id });
});

it("dos administradores que se quitan el acceso a la vez no dejan el sitio sin ninguno", async () => {
  for (let i = 0; i < 10; i++) {
    await db.user.deleteMany();
    const [a, b] = [await add("a", "ADMIN"), await add("b", "ADMIN")];
    const results = await Promise.allSettled([changeUser(db, a.id, b.id, "remove-admin"), changeUser(db, b.id, a.id, "suspend")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.user.count({ where: { role: "ADMIN", status: "ACTIVE" } })).toBe(1);
  }
});

it("rechaza cambios propios, de no administradores y a cuentas sin confirmar", async () => {
  const [a, u, n] = [await add("a", "ADMIN"), await add("u"), await add("n", "USER", { emailVerified: false })];
  await expect(changeUser(db, a.id, a.id, "remove-admin")).rejects.toThrow(/propia cuenta/);
  await expect(changeUser(db, u.id, a.id, "suspend")).rejects.toThrow(/permiso/);
  await expect(changeUser(db, a.id, n.id, "make-admin")).rejects.toThrow(/confirmado/);
  expect(await db.auditLog.count()).toBe(0);
});

it("la base impide dos solicitudes pendientes", async () => {
  const u = await add("u");
  const data = { userId: u.id, topic: "t", motivation: "m" };
  await db.instructorApplication.create({ data });
  await expect(db.instructorApplication.create({ data })).rejects.toMatchObject({ code: "P2002" });
});
