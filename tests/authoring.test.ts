import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/modules/auth/policy";
import { parseCourse, parseModule } from "@/modules/authoring/course-file";
import { orderOf, placeModule, sameStructure, stepLesson } from "@/modules/authoring/rules";
import * as schemas from "@/modules/authoring/schemas";
import * as s from "@/modules/authoring/service";

const url = process.env.TEST_DATABASE_URL;
if (!url || url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL debe ser una base exclusiva para pruebas.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
let owner: Actor, partner: Actor, stranger: Actor, admin: Actor, categoryId: string;

async function person(name: string, extra: Partial<Actor> = {}): Promise<Actor> {
  const u = await db.user.create({ data: { name, email: `${name}@example.com`, emailVerified: true, role: extra.role ?? "USER", instructor: extra.role ? undefined : { create: { slug: name, headline: "x", bio: "" } } } });
  return { id: u.id, role: "USER", status: "ACTIVE", twoFactorEnabled: true, isInstructor: !extra.role, ...extra };
}
beforeEach(async () => {
  await db.course.deleteMany(); await db.category.deleteMany(); await db.auditLog.deleteMany(); await db.user.deleteMany();
  [owner, partner, stranger, admin] = [await person("titular"), await person("socia"), await person("ajeno"), await person("admin", { role: "ADMIN" })];
  categoryId = (await db.category.create({ data: { name: "Datos", slug: "datos" } })).id;
});
afterAll(() => db.$disconnect());

const details = (x = {}) => ({ title: "Curso de prueba", subtitle: "Un subtítulo suficientemente largo", description: "d".repeat(90), categoryId, level: "BEGINNER" as const, demoUrl: null, outcomes: ["a", "b"], requirements: [], ...x });
const lessonData = (x = {}) => ({ title: "Clase uno", content: "Texto", minutes: 5, isPreview: false, isRequired: true, isVisible: true, ...x });
const get = (id: string) => db.course.findUniqueOrThrow({ where: { id }, include: { modules: { orderBy: { position: "asc" }, include: { lessons: { orderBy: { position: "asc" } } } }, instructors: true, reviews: { orderBy: { createdAt: "asc" } } } });

async function complete() {
  const id = await s.createCourse(db, owner, { title: "Curso de prueba", categoryId });
  await s.updateDetails(db, owner, id, details());
  const moduleId = (await get(id)).modules[0]!.id;
  const lessonId = await s.addLesson(db, owner, id, moduleId, { type: "TEXT", title: "Clase uno" });
  await s.updateLesson(db, owner, id, lessonId, lessonData());
  return { id, moduleId, lessonId };
}
async function published() {
  const c = await complete();
  await s.submit(db, owner, c.id, "");
  await s.decide(db, admin, { reviewId: (await get(c.id)).reviews[0]!.id, approve: true, comments: "" });
  return c;
}
const pending = async (id: string) => (await db.courseReview.findFirstOrThrow({ where: { courseId: id, status: "PENDING" } })).id;

describe("permisos del editor", () => {
  it("nadie ajeno puede cambiar un curso por ninguna vía", async () => {
    const { id, moduleId, lessonId } = await complete();
    const student = { ...stranger, isInstructor: false };
    for (const who of [stranger, student, { ...owner, status: "SUSPENDED" as const }, { ...admin, twoFactorEnabled: false }]) {
      const tries = [
        s.updateDetails(db, who, id, details()), s.updatePrice(db, who, id, { price: 0, inSubscription: true }), s.addModule(db, who, id, "Módulo"), s.renameModule(db, who, id, moduleId, "Otro"), s.deleteModule(db, who, id, moduleId),
        s.addLesson(db, who, id, moduleId, { type: "TEXT", title: "Otra" }), s.updateLesson(db, who, id, lessonId, lessonData()), s.deleteLesson(db, who, id, lessonId), s.saveOrder(db, who, id, []), s.saveQuiz(db, who, id, lessonId, { passPct: 50, maxAttempts: null, shuffle: false, questions: [] }),
        s.submit(db, who, id, ""), s.withdraw(db, who, id), s.setArchived(db, who, id, true), s.deleteDraft(db, who, id), s.duplicate(db, who, id), s.removeAsset(db, who, id, "x"), s.attachAsset(db, who, id, { kind: "cover" }, { id: "x", name: "x", mime: "x", size: 1 }),
        s.invite(db, who, id, { email: "socia@example.com", sharePct: 10 }), s.cancelInvitation(db, who, id, "x"), s.removeInstructor(db, who, id, owner.id),
      ];
      for (const r of await Promise.allSettled(tries)) expect(r).toMatchObject({ status: "rejected", reason: expect.any(s.RuleError) });
    }
  });
  it("no se puede tocar una clase de otro curso usando el propio", async () => {
    const mine = await complete(), other = await complete();
    await expect(s.updateLesson(db, owner, mine.id, other.lessonId, lessonData())).rejects.toThrow(/ya no existe/);
    await expect(s.addLesson(db, owner, mine.id, other.moduleId, { type: "TEXT", title: "Clase" })).rejects.toThrow(/ya no existe/);
    await expect(s.saveOrder(db, owner, mine.id, [{ id: mine.moduleId, lessons: [other.lessonId] }])).rejects.toThrow(/cambió/);
  });
});

describe("publicación", () => {
  it("un curso incompleto no se envía y uno en revisión no se edita", async () => {
    const id = await s.createCourse(db, owner, { title: "Vacío", categoryId });
    await expect(s.submit(db, owner, id, "")).rejects.toThrow(/requisitos/);
    const c = await complete();
    await s.submit(db, owner, c.id, "nota");
    await expect(s.updateDetails(db, owner, c.id, details())).rejects.toThrow(/en revisión/);
    await expect(s.updateLesson(db, owner, c.id, c.lessonId, lessonData())).rejects.toThrow(/en revisión/);
    await s.withdraw(db, owner, c.id);
    expect((await get(c.id)).status).toBe("DRAFT");
  });
  it("devolver exige motivo; corregir y aprobar publica", async () => {
    const { id } = await complete();
    await s.submit(db, owner, id, "");
    await expect(s.decide(db, owner, { reviewId: await pending(id), approve: true, comments: "" })).rejects.toThrow(/permiso/);
    await expect(s.decide(db, admin, { reviewId: await pending(id), approve: false, comments: "" })).rejects.toThrow(/corregirse/);
    await s.decide(db, admin, { reviewId: await pending(id), approve: false, comments: "Falta un ejemplo claro." });
    expect((await get(id)).status).toBe("RETURNED");
    await s.submit(db, owner, id, "");
    const review = await pending(id);
    const both = await Promise.allSettled([s.decide(db, admin, { reviewId: review, approve: true, comments: "" }), s.decide(db, admin, { reviewId: review, approve: false, comments: "Dos personas a la vez." })]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
  it("nunca se publica sin revisión mediante archivar y restaurar", async () => {
    const { id } = await complete();
    await expect(s.setArchived(db, owner, id, true)).rejects.toThrow(/publicados/);
    await expect(s.setArchived(db, owner, id, false)).rejects.toThrow(/publicados/);
  });
  it("título y precio publicados esperan aprobación; revertirlos la cancela", async () => {
    const { id } = await published();
    const slug = (await get(id)).slug;
    await s.updateDetails(db, owner, id, details({ title: "Título nuevo", subtitle: "Este subtítulo cambia de inmediato" }));
    await s.updatePrice(db, owner, id, { price: 4900, inSubscription: true });
    let c = await get(id);
    expect(c).toMatchObject({ title: "Curso de prueba", price: 0, pendingTitle: "Título nuevo", pendingPrice: 4900, status: "PUBLISHED", subtitle: "Este subtítulo cambia de inmediato" });
    expect(c.reviews.filter((r) => r.status === "PENDING")).toHaveLength(1);
    await s.decide(db, admin, { reviewId: await pending(id), approve: true, comments: "" });
    c = await get(id);
    expect(c).toMatchObject({ title: "Título nuevo", price: 4900, pendingTitle: null, pendingPrice: null, slug });
    expect(c.searchText).toContain("titulo nuevo");
    await s.updatePrice(db, owner, id, { price: 100, inSubscription: true });
    await s.updatePrice(db, owner, id, { price: 4900, inSubscription: true });
    expect((await get(id)).reviews.some((r) => r.status === "PENDING")).toBe(false);
  });
  it("no se aprueba un precio distinto del que se estaba revisando", async () => {
    const { id } = await published();
    await s.updatePrice(db, owner, id, { price: 10000, inSubscription: true });
    const seen = await pending(id);
    await s.updatePrice(db, owner, id, { price: 10000, inSubscription: false });
    expect(await pending(id)).toBe(seen);
    await s.updatePrice(db, owner, id, { price: 90000, inSubscription: true });
    await expect(s.decide(db, admin, { reviewId: seen, approve: true, comments: "" })).rejects.toThrow(/ya se resolvió/);
    expect((await get(id)).price).toBe(0);
  });
  it("un curso publicado no puede quedar incompleto y sus clases nuevas nacen ocultas", async () => {
    const { id, moduleId, lessonId } = await published();
    await expect(s.deleteLesson(db, owner, id, lessonId)).rejects.toThrow(/debe seguir completo/);
    await expect(s.updateLesson(db, owner, id, lessonId, lessonData({ content: "" }))).rejects.toThrow(/falta el texto/);
    await expect(s.updateDetails(db, owner, id, details({ outcomes: [] }))).rejects.toThrow(/debe seguir completo/);
    expect((await get(id)).modules[0]!.lessons).toHaveLength(1);
    const video = await s.addLesson(db, owner, id, moduleId, { type: "VIDEO", title: "Nueva" });
    expect(await get(id)).toMatchObject({ lessonCount: 1, durationSec: 300 });
    await expect(s.updateLesson(db, owner, id, video, lessonData())).rejects.toThrow(/subir el video/);
    await expect(s.deleteDraft(db, owner, id)).rejects.toThrow(/se archiva/);
  });
});

describe("instructores", () => {
  it("el reparto suma 100 siempre y el coinstructor no toca el precio", async () => {
    const { id } = await complete();
    const total = async () => (await get(id)).instructors.reduce((n, i) => n + i.sharePct, 0);
    const invite = async (sharePct: number) => { await s.invite(db, owner, id, { email: "socia@example.com", sharePct }); return (await db.courseInvitation.findFirstOrThrow({ where: { courseId: id, status: "PENDING" } })).id; };
    const first = await invite(30);
    await expect(s.respond(db, stranger, first, true)).rejects.toThrow(/ya no existe/);
    await expect(s.updateDetails(db, partner, id, details())).rejects.toThrow();
    const twice = await Promise.allSettled([s.respond(db, partner, first, true), s.respond(db, partner, first, true)]);
    expect(twice.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await total()).toBe(100);
    await s.updateDetails(db, partner, id, details({ title: "Editado por la socia" }));
    await expect(s.updatePrice(db, partner, id, { price: 1, inSubscription: true })).rejects.toThrow(/titular/);
    await expect(s.removeInstructor(db, partner, id, owner.id)).rejects.toThrow(/titular/);
    await s.respond(db, partner, await invite(55), true);
    expect((await get(id)).instructors.map((i) => i.sharePct).sort()).toEqual([45, 55]);
    await s.removeInstructor(db, partner, id, partner.id);
    expect((await get(id)).instructors).toMatchObject([{ userId: owner.id, sharePct: 100 }]);
  });
});

describe("temario", () => {
  const tree = [{ id: "m1", lessons: [{ id: "a" }, { id: "b" }] }, { id: "m2", lessons: [] as { id: string }[] }, { id: "m3", lessons: [{ id: "c" }] }];
  it("las flechas cruzan módulos y se detienen en los bordes", () => {
    expect(orderOf(stepLesson(tree, "a", 1))[0]!.lessons).toEqual(["b", "a"]);
    expect(orderOf(stepLesson(tree, "b", 1)).map((m) => m.lessons)).toEqual([["a"], ["b"], ["c"]]);
    expect(orderOf(stepLesson(tree, "c", -1)).map((m) => m.lessons)).toEqual([["a", "b"], ["c"], []]);
    expect(stepLesson(tree, "a", -1)).toEqual(tree);
    expect(placeModule(tree, "m3", 0).map((m) => m.id)).toEqual(["m3", "m1", "m2"]);
  });
  it("rechaza órdenes con clases repetidas o faltantes", () => {
    expect(sameStructure(tree, orderOf(stepLesson(tree, "b", 1)))).toBe(true);
    expect(sameStructure(tree, [{ id: "m1", lessons: ["a", "a"] }, { id: "m2", lessons: ["b"] }, { id: "m3", lessons: ["c"] }])).toBe(false);
    expect(sameStructure(tree, [{ id: "m1", lessons: ["a", "b", "c"] }])).toBe(false);
  });
  it("guarda el cuestionario y duplica sin archivos", async () => {
    const { id, moduleId } = await complete();
    const quiz = await s.addLesson(db, owner, id, moduleId, { type: "QUIZ", title: "Repaso" });
    const q = { text: "¿Dos más dos?", explanation: "", options: [{ text: "4", isCorrect: true }, { text: "5", isCorrect: false }] };
    await s.saveQuiz(db, owner, id, quiz, { passPct: 60, maxAttempts: 3, shuffle: true, questions: [q, q] });
    const copy = await s.duplicate(db, owner, id);
    expect(await get(copy)).toMatchObject({ status: "DRAFT", title: "Curso de prueba (copia)", lessonCount: 2, coverId: null });
    expect(await db.option.count({ where: { question: { quiz: { lesson: { module: { courseId: copy } } } } } })).toBe(4);
    expect(schemas.quiz.safeParse({ passPct: 60, maxAttempts: null, shuffle: false, questions: [{ ...q, options: q.options.map((o) => ({ ...o, isCorrect: false })) }] }).success).toBe(false);
  });
  it("guardar los datos de una clase no altera la duración del video", async () => {
    const { id, moduleId } = await complete();
    const lessonId = await s.addLesson(db, owner, id, moduleId, { type: "VIDEO", title: "Video" });
    const file = (x: string) => ({ id: x, name: "v.mp4", mime: "video/mp4", size: 1 });
    await s.attachAsset(db, owner, id, { kind: "video", lessonId, durationSec: 312 }, file("video-uno"));
    await s.updateLesson(db, owner, id, lessonId, lessonData({ minutes: 0 }));
    expect((await get(id)).durationSec).toBe(612);
    expect(await s.attachAsset(db, owner, id, { kind: "video", lessonId, durationSec: 60 }, file("video-dos"))).toEqual(["video-uno"]);
    await s.removeAsset(db, owner, id, "video-dos");
    expect((await get(id)).durationSec).toBe(300);
  });
  it("convierte precios sin errores de redondeo", () => {
    const cents = (price: string) => schemas.price.parse({ price, inSubscription: true }).price;
    expect([cents("0"), cents("19,99"), cents("4.35"), cents("1.1")]).toEqual([0, 1999, 435, 110]);
    for (const bad of ["-1", "1e3", "10000", "1.999", ""]) expect(schemas.price.safeParse({ price: bad, inSubscription: true }).success).toBe(false);
  });
});

describe("curso en archivos", () => {
  const sheet = (x = {}) => JSON.stringify({ title: "Curso en archivos", subtitle: "Un subtítulo suficientemente largo", description: "d".repeat(90), category: "datos", level: "BEGINNER", price: "25,50", outcomes: ["a", "b"], requirements: [], ...x });
  const source = "# Inicio\n\n::: clase Primera | 12 | muestra\nHola\n\n```md\n# No es un módulo\n```\n\n::: cuestionario Repaso | 5 | opcional\n? ¿Cuánto es 2 + 2?\n- 3\n+ 4\n> Se suman.\n";
  const course = (x = {}) => parseCourse(sheet(x), [{ name: "01.md", source }]);

  it("lee clases, marcas y cuestionarios", () => {
    const m = parseModule("01.md", source);
    expect(m.title).toBe("Inicio");
    expect(m.lessons[0]).toMatchObject({ type: "TEXT", title: "Primera", minutes: 12, isPreview: true, isRequired: true, content: "Hola\n\n```md\n# No es un módulo\n```" });
    expect(m.lessons[1]).toMatchObject({ type: "QUIZ", isRequired: false, questions: [{ text: "¿Cuánto es 2 + 2?", explanation: "Se suman.", options: [{ text: "3", isCorrect: false }, { text: "4", isCorrect: true }] }] });
  });
  it("explica dónde está el error", () => {
    expect(() => parseModule("01.md", "sin título")).toThrow("falta el título");
    expect(() => parseModule("01.md", "# A\n::: clase B | 5 | gratis\nx")).toThrow("“gratis”");
    expect(() => parseModule("01.md", "# A\n::: cuestionario B | 5\nhola")).toThrow("no empieza con");
    expect(() => parseCourse("{", [])).toThrow("JSON");
    expect(() => parseCourse(sheet(), [{ name: "1", source: "# Uno\n::: cuestionario Repaso | 5\n? ¿Sí?\n- a\n- b" }])).toThrow("correcta");
    expect(() => parseCourse(sheet(), [{ name: "1", source: "# Uno\n::: clase Primera\nx" }])).toThrow("número");
  });
  it("crea un borrador listo para revisar", async () => {
    const id = await s.importCourse(db, owner, course());
    const c = await db.course.findUniqueOrThrow({ where: { id }, include: { modules: { include: { lessons: { include: { quiz: { include: { questions: { include: { options: true } } } } }, orderBy: { position: "asc" } } } }, instructors: true } });
    expect(c).toMatchObject({ status: "DRAFT", price: 2550, slug: "curso-en-archivos", lessonCount: 2, durationSec: 17 * 60 });
    expect(c.instructors).toMatchObject([{ userId: owner.id, isOwner: true, sharePct: 100 }]);
    expect(c.modules[0]!.lessons[1]!.quiz!.questions[0]!.options).toHaveLength(2);
    await s.submit(db, owner, id, "");
  });
  it("rechaza a quien no enseña, los repetidos y una categoría que no existe", async () => {
    await expect(s.importCourse(db, { ...stranger, isInstructor: false }, course())).rejects.toThrow("Necesitas ser instructor");
    await expect(s.importCourse(db, { ...owner, status: "SUSPENDED" }, course())).rejects.toThrow("Necesitas ser instructor");
    await expect(s.importCourse(db, owner, course({ category: "Cocina" }))).rejects.toThrow("Cocina");
    await s.importCourse(db, owner, course());
    await expect(s.importCourse(db, owner, course())).rejects.toThrow("Ya tienes");
    await s.importCourse(db, partner, course());
    expect(await db.course.count()).toBe(2);
  });
});
