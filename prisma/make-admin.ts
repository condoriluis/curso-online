import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error("Uso: npm run admin -- correo@ejemplo.com");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const { count } = await db.user.updateMany({ where: { email, emailVerified: true, status: "ACTIVE" }, data: { role: "ADMIN" } });
console.log(count ? `${email} ya es administrador. Debe activar la verificación en dos pasos.` : "No hay una cuenta activa y con el correo confirmado para esa dirección.");
await db.$disconnect();
if (!count) process.exitCode = 1;
