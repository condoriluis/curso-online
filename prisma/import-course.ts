import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { FileError, parseCourse } from "../src/modules/authoring/course-file";
import { importCourse, RuleError } from "../src/modules/authoring/service";

const [folder, email] = process.argv.slice(2);
if (!folder || !email) throw new Error("Uso: npm run curso -- carpeta instructor@ejemplo.com");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
try {
  const names = (await readdir(folder)).filter((f) => f.endsWith(".md")).sort();
  const course = parseCourse(await readFile(join(folder, "curso.json"), "utf8"), await Promise.all(names.map(async (name) => ({ name, source: await readFile(join(folder, name), "utf8") }))));
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() }, include: { instructor: true } });
  if (!user) throw new RuleError("No hay una cuenta con ese correo.");
  const id = await importCourse(db, { ...user, isInstructor: Boolean(user.instructor) }, course);
  console.log(`“${course.title}” quedó como borrador: ${course.modules.length} módulos y ${course.modules.flatMap((m) => m.lessons).length} clases.\nRevísalo en /instructor/cursos/${id}`);
} catch (e) {
  if (!(e instanceof FileError || e instanceof RuleError)) throw e;
  console.error(e.message);
  process.exitCode = 1;
} finally { await db.$disconnect(); }
