/** Vacía la base de pruebas, aplica las migraciones y carga los datos de ejemplo. */
import { execFileSync } from "node:child_process";
import { Client } from "pg";

if (!process.env.E2E_DATABASE_URL || process.env.DATABASE_URL !== process.env.E2E_DATABASE_URL) throw new Error("Este script solo se ejecuta sobre E2E_DATABASE_URL.");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public');
await client.end();
// En Windows, npx es un .cmd y solo se ejecuta a través de la consola.
const shell = process.platform === "win32";
execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", shell });
execFileSync("npx", ["tsx", "prisma/seed.ts"], { stdio: "inherit", shell, env: { ...process.env, NODE_ENV: "development" } });

// Cuentas propias para las pruebas que corren en paralelo.
const { db } = await import("../src/modules/db");
const { hashPassword } = await import("better-auth/crypto");
const people = [["Vera Paz", "revision@example.com", "ADMIN"], ["Eva Rojas", "vencida@example.com", "ADMIN"], ["Hugo Lino", "accesos@example.com", "ADMIN"], ["Vilma Roca", "ventas@example.com", "ADMIN"], ["Omar Nina", "finanzas@example.com", "ADMIN"], ["Alba Ríos", "contenido@example.com", "ADMIN"], ["Nadia Cruz", "despedida@example.com", "USER"], ["Leo Pinto", "calidad@example.com", "ADMIN"], ["Rita Sol", "calidad2@example.com", "USER"], ["Pía Luna", "planes@example.com", "ADMIN"], ["Iván Soto", "compras@example.com", "USER"], ["Tito Vega", "telefono@example.com", "USER"], ["Gael Mora", "dispositivos@example.com", "USER"], ["Sara Mena", "suscrita@example.com", "USER"], ["Elena Șerban Őri", "elena@example.com", "USER"], ["Bruno Gil", "bruno@example.com", "USER"]] as const;
for (const [name, email, role] of people) {
  const user = await db.user.create({ data: { name, email, emailVerified: true, role } });
  await db.account.create({ data: { userId: user.id, accountId: user.id, providerId: "credential", password: await hashPassword("curso-demo-2026") } });
}
await db.$disconnect();
