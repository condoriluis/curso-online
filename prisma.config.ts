import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // "prisma generate" no necesita conexión, así que la variable puede faltar.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
