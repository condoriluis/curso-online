/** Vacía la base de pruebas, aplica las migraciones y carga los datos de ejemplo. */
import { execFileSync } from "node:child_process";
import { Client } from "pg";

if (!process.env.E2E_DATABASE_URL || process.env.DATABASE_URL !== process.env.E2E_DATABASE_URL) throw new Error("Este script solo se ejecuta sobre E2E_DATABASE_URL.");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public');
await client.end();
execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit" });
execFileSync("npx", ["tsx", "prisma/seed.ts"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "development" } });
