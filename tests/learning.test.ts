import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { learnerAccess, type Actor } from "@/modules/auth/policy";
import { RuleError } from "@/modules/authoring/service";
import { attemptsLeft, counted, creditSeconds, grade, newCode, normalizeCode, progressOf, resumeLesson } from "@/modules/learning/rules";
import * as s from "@/modules/learning/service";
import { toVtt } from "@/modules/storage/captions";

const url = process.env.TEST_DATABASE_URL;
if (!url || url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL debe ser una base exclusiva para pruebas.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
let teacher: Actor, student: Actor, other: Actor, admin: Actor, courseId: string, text: string, video: string, quiz: string, hidden: string;
let questions: { id: string; options: { id: string; isCorrect: boolean }[] }[];

async function person(name: string, extra: Partial<Actor> = {}): Promise<Actor> {
  const u = await db.user.create({ data: { name, email: `${name}@example.com`, emailVerified: true, role: extra.role ?? "USER" } });
  return { id: u.id, role: "USER", status: "ACTIVE", twoFactorEnabled: true, isInstructor: false, ...extra };
}
beforeEach(async () => {
  await db.course.deleteMany(); await db.category.deleteMany(); await db.auditLog.deleteMany(); await db.user.deleteMany();
  [teacher, student, other, admin] = [await person("docente", { isInstructor: true }), await person("alumna"), await person("ajeno"), await person("admin", { role: "ADMIN" })];
  const category = await db.category.create({ data: { name: "Datos", slug: "datos" } });
  const q = { create: [{ text: "Correcta", isCorrect: true, position: 0 }, { text: "Mala", position: 1 }] };
  const course = await db.course.create({
    data: {
      slug: "curso", title: "Curso", subtitle: "", description: "", level: "BEGINNER", price: 0, status: "PUBLISHED", publishedAt: new Date(), durationSec: 600, categoryId: category.id,
      instructors: { create: { userId: teacher.id, isOwner: true } },
      modules: { create: { title: "M", position: 0, lessons: { create: [
        { title: "Texto", type: "TEXT", content: "x", position: 0 }, { title: "Video", type: "VIDEO", durationSec: 100, position: 1, isRequired: false },
        { title: "Quiz", type: "QUIZ", position: 2, quiz: { create: { passPct: 50, maxAttempts: 2, questions: { create: [{ text: "1", position: 0, options: q }, { text: "2", position: 1, options: q }] } } } },
        { title: "Oculta", type: "TEXT", content: "x", position: 3, isVisible: false },
      ] } } },
    },
    include: { modules: { include: { lessons: { orderBy: { position: "asc" }, include: { quiz: { include: { questions: { orderBy: { position: "asc" }, include: { options: true } } } } } } } } },
  });
  courseId = course.id;
  const l = course.modules[0]!.lessons;
  [text, video, quiz, hidden] = l.map((x) => x.id) as [string, string, string, string];
  questions = l[2]!.quiz!.questions;
});
afterAll(() => db.$disconnect());
const pick = (right: number) => Object.fromEntries(questions.map((q, i) => [q.id, [q.options.find((o) => o.isCorrect === i < right)!.id]]));

describe("reglas de estudio", () => {
  const l = (id: string, isRequired = true) => ({ id, isRequired });
  it("el avance cuenta las obligatorias, y 100 % es terminado de verdad", () => {
    expect(progressOf([l("a"), l("b", false)], new Set(["a"]))).toMatchObject({ pct: 100, complete: true, total: 1 });
    expect(progressOf(Array.from({ length: 300 }, (_, i) => l(String(i))), new Set(Array.from({ length: 299 }, (_, i) => String(i))))).toMatchObject({ pct: 99, complete: false });
    expect(counted([l("a", false), l("b", false)])).toHaveLength(2);
    expect(progressOf([], new Set())).toMatchObject({ pct: 0, complete: false });
  });
  it("continúa en la clase abierta o en la primera pendiente", () => {
    const all = [l("a"), l("b"), l("c")];
    expect(resumeLesson(all, new Set(["a"]), "c")?.id).toBe("c");
    expect(resumeLesson(all, new Set(["a", "c"]), "c")?.id).toBe("b");
    expect(resumeLesson(all, new Set(["a", "b", "c"]), "c")?.id).toBe("c");
    expect(resumeLesson(all, new Set(), "borrada")?.id).toBe("a");
  });
  it("marcar todo no aprueba y el límite no se redondea a favor", () => {
    const q = (id: string) => ({ id, text: "", explanation: "", options: [{ id: `${id}1`, text: "", isCorrect: true }, { id: `${id}2`, text: "", isCorrect: false }] });
    expect(grade([q("a")], { a: ["a1", "a2"] }, 50)).toMatchObject({ scorePct: 0, passed: false });
    const three = ["a", "b", "c"].map(q);
    expect(grade(three, { a: ["a1"], b: ["b1"], c: ["c2"] }, 67)).toMatchObject({ scorePct: 66, passed: false });
    expect(grade(three, { a: ["a1"], b: ["b1"], c: ["c2"] }, 66).passed).toBe(true);
    expect([attemptsLeft(null, 0, 99), attemptsLeft(2, 1, 3), attemptsLeft(2, 0, 5)]).toEqual([null, 0, 0]);
  });
  it("no acredita más tiempo del transcurrido", () => {
    const now = new Date(1e12), ago = (s: number) => new Date(1e12 - s * 1000);
    expect([creditSeconds(60, null, now), creditSeconds(15, ago(15), now), creditSeconds(60, ago(3), now), creditSeconds(9999, ago(9999), now), creditSeconds(10, ago(-5), now)]).toEqual([30, 15, 3, 60, 0]);
  });
  it("el código se reconoce sin guiones ni mayúsculas", () => {
    const code = newCode();
    expect(code).toMatch(/^([2-9A-HJ-NP-Z]{4}-){2}[2-9A-HJ-NP-Z]{4}$/);
    expect(normalizeCode(` ${code.toLowerCase().replaceAll("-", " ")} `)).toBe(code);
  });
  it("el acceso depende de la inscripción, la cuenta y el curso", () => {
    const course = { status: "PUBLISHED", instructorIds: ["t"] }, me: Actor = { id: "x", role: "USER", status: "ACTIVE", isInstructor: false };
    expect(learnerAccess(me, course, "ACTIVE")).toBe("student");
    expect(learnerAccess(me, { ...course, status: "ARCHIVED" }, "ACTIVE")).toBe("student");
    expect(learnerAccess(me, course, "REVOKED")).toBeNull();
    expect(learnerAccess(me, course, null)).toBeNull();
    expect(learnerAccess({ ...me, status: "SUSPENDED" }, course, "ACTIVE")).toBeNull();
    expect(learnerAccess({ ...me, id: "t", isInstructor: true }, course, null)).toBe("editor");
    expect(learnerAccess({ ...me, role: "ADMIN" }, course, null)).toBeNull();
  });
  it("convierte subtítulos SRT, también en Windows-1252", () => {
    const srt = Buffer.from("1\r\n00:00:01,000 --> 00:00:02,500\r\nIluminación, año\r\n", "latin1");
    expect(toVtt(srt).toString()).toBe("WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.500\nIluminación, año\n");
    expect(() => toVtt(Buffer.from("hola"))).toThrow(/válidos/);
  });
});

describe("acceso", () => {
  it("sin inscripción no se puede hacer nada en el curso", async () => {
    const lost = await person("retirada");
    await s.enrollFree(db, lost, courseId);
    await s.revokeEnrollment(db, admin, (await db.enrollment.findFirstOrThrow({ where: { userId: lost.id } })).id);
    for (const who of [other, lost]) {
      const tries = [
        s.setLessonDone(db, who, text, true), s.submitQuiz(db, who, quiz, pick(2)), s.addNote(db, who, text, "n", null), s.ask(db, who, text, "Pregunta", "x"), s.saveRating(db, who, courseId, { stars: 5, comment: "Muy bueno" }),
        s.claimCertificate(db, who, courseId), s.recordWatch(db, who, { lessonId: video, position: 1, seconds: 1 }), s.grantAttempt(db, who, quiz, who.id), s.enrollManually(db, who, who.id, courseId), s.setCertificateRevoked(db, who, "x", true), s.revokeEnrollment(db, who, "x"),
      ];
      for (const r of await Promise.allSettled(tries)) expect(r).toMatchObject({ status: "rejected", reason: expect.any(RuleError) });
    }
    await expect(s.enrollFree(db, lost, courseId)).rejects.toThrow(/Se retiró/);
    await s.enrollManually(db, admin, lost.id, courseId);
    await s.setLessonDone(db, lost, text, true);
  });
  it("un curso de pago o sin publicar no admite inscripción gratuita", async () => {
    await db.course.update({ where: { id: courseId }, data: { price: 100 } });
    await expect(s.enrollFree(db, student, courseId)).rejects.toThrow(/de pago/);
    await db.course.update({ where: { id: courseId }, data: { price: 0, status: "DRAFT" } });
    await expect(s.enrollFree(db, student, courseId)).rejects.toThrow(/no admite/);
    await expect(s.enrollManually(db, admin, student.id, courseId)).rejects.toThrow(/publicado/);
  });
  it("dos clics crean una sola inscripción; quien enseña no se inscribe", async () => {
    await Promise.all([s.enrollFree(db, student, courseId), s.enrollFree(db, student, courseId)]);
    expect(await db.enrollment.count()).toBe(1);
    await expect(s.enrollFree(db, teacher, courseId)).rejects.toThrow(/Enseñas/);
  });
});

describe("avance y certificado", () => {
  beforeEach(async () => { await s.enrollFree(db, student, courseId); });
  it("se emite una sola vez al terminar lo obligatorio y conserva los datos", async () => {
    await expect(s.setLessonDone(db, student, quiz, true)).rejects.toThrow(/al aprobarlo/);
    await expect(s.setLessonDone(db, student, hidden, true)).rejects.toThrow(/no está disponible/);
    expect(await s.setLessonDone(db, student, text, true)).toBeNull();
    await expect(s.claimCertificate(db, student, courseId)).rejects.toThrow(/quedan clases/);
    const { passed, issued } = await s.submitQuiz(db, student, quiz, pick(2));
    expect([passed, issued?.courseTitle]).toEqual([true, "Curso"]);
    await db.user.update({ where: { id: student.id }, data: { name: "Otro nombre" } });
    await s.setLessonDone(db, student, text, false);
    expect(await s.setLessonDone(db, student, text, true)).toBeNull();
    expect(await db.certificate.findMany()).toMatchObject([{ studentName: "alumna", code: issued!.code }]);
    const { id } = await db.certificate.findFirstOrThrow();
    await s.setCertificateRevoked(db, admin, id, true);
    await expect(s.setCertificateRevoked(db, admin, id, true)).rejects.toThrow(/ya estaba/);
  });
  it("dos finales simultáneos emiten un solo certificado", async () => {
    await db.lesson.update({ where: { id: quiz }, data: { isVisible: false } });
    await db.lesson.update({ where: { id: video }, data: { isRequired: true } });
    const r = await Promise.all([s.setLessonDone(db, student, text, true), s.setLessonDone(db, student, video, true)]);
    expect(r.filter(Boolean)).toHaveLength(1);
    expect(await db.certificate.count()).toBe(1);
  });
  it("si lo pendiente deja de exigirse, puede pedir el certificado", async () => {
    await s.setLessonDone(db, student, text, true);
    await db.lesson.update({ where: { id: quiz }, data: { isRequired: false } });
    expect((await s.claimCertificate(db, student, courseId)).code).toBeTruthy();
  });
  it("los intentos se respetan aunque se envíen a la vez, y solo quien enseña concede otro", async () => {
    await expect(s.submitQuiz(db, student, quiz, {})).rejects.toThrow(/Responde todas/);
    await expect(s.submitQuiz(db, student, quiz, { ...pick(2), ajena: ["x"] })).rejects.toThrow(/cambió/);
    const r = await Promise.allSettled([1, 2, 3, 4].map(() => s.submitQuiz(db, student, quiz, pick(0))));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(2);
    await expect(s.grantAttempt(db, student, quiz, student.id)).rejects.toThrow();
    const grants = await Promise.allSettled([s.grantAttempt(db, teacher, quiz, student.id), s.grantAttempt(db, teacher, quiz, student.id)]);
    expect(grants.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect((await s.submitQuiz(db, student, quiz, pick(1))).passed).toBe(true);
    await expect(s.submitQuiz(db, student, quiz, pick(1))).rejects.toThrow(/Ya aprobaste/);
  });
  it("guarda la posición sin pasar del final y no duplica el tiempo entre pestañas", async () => {
    const t0 = new Date("2026-12-24T23:59:40Z"), at = (n: number) => new Date(t0.getTime() + n * 1000);
    await s.recordWatch(db, student, { lessonId: video, position: 15, seconds: 15 }, t0);
    const both = await Promise.all([s.recordWatch(db, student, { lessonId: video, position: 30, seconds: 15 }, at(15)), s.recordWatch(db, student, { lessonId: video, position: 31, seconds: 15 }, at(15))]);
    expect(both.reduce((a, b) => a + b)).toBe(15);
    await s.recordWatch(db, student, { lessonId: video, position: 9999, seconds: 15 }, at(30));
    expect((await db.lessonProgress.findFirstOrThrow()).positionSec).toBe(100);
    expect((await db.watchTime.findMany({ orderBy: { date: "asc" } })).map((w) => w.seconds)).toEqual([30, 15]);
  });
});

describe("preguntas y reseñas", () => {
  beforeEach(async () => { await s.enrollFree(db, student, courseId); });
  it("la pregunta espera respuesta, vuelve a la bandeja y avisa a quien corresponde", async () => {
    const asked = await s.ask(db, student, text, "¿Por qué?", "No entiendo");
    expect(asked.emails).toEqual(["docente@example.com"]);
    const thread = () => db.thread.findUniqueOrThrow({ where: { id: asked.id }, include: { replies: true } });
    await expect(s.answer(db, other, asked.id, "x")).rejects.toThrow(/acceso/);
    await db.user.update({ where: { id: student.id }, data: { emailNotices: false } });
    expect((await s.answer(db, teacher, asked.id, "Porque sí")).emails).toEqual([]);
    expect(await thread()).toMatchObject({ answered: true, replies: [{ isInstructor: true }] });
    expect(await db.notification.count({ where: { userId: student.id } })).toBe(1);
    await s.answer(db, student, asked.id, "Sigo sin entender");
    expect((await thread()).answered).toBe(false);
    await expect(s.changeThread(db, student, asked.id, "hide")).rejects.toThrow(/No puedes/);
    await expect(s.changeThread(db, student, asked.id, "delete")).rejects.toThrow(/respuestas/);
    await s.changeThread(db, teacher, asked.id, "hide");
    await expect(s.answer(db, student, asked.id, "x")).rejects.toThrow(/ya no existe/);
    const reply = (await thread()).replies[0]!;
    await expect(s.changeReply(db, student, reply.id, "delete")).rejects.toThrow(/No puedes/);
  });
  it("las notas son privadas", async () => {
    await s.addNote(db, student, text, "Mía", 5);
    const note = await db.note.findFirstOrThrow();
    expect(note.atSec).toBeNull();
    await expect(s.editNote(db, other, note.id, "x")).rejects.toThrow(/ya no existe/);
    await expect(s.editNote(db, admin, note.id, null)).rejects.toThrow(/ya no existe/);
  });
  it("una reseña por persona actualiza el promedio; quien enseña no reseña", async () => {
    await s.enrollFree(db, other, courseId);
    await Promise.all([s.saveRating(db, student, courseId, { stars: 5, comment: "Excelente" }), s.saveRating(db, other, courseId, { stars: 2, comment: "Regular" })]);
    await s.saveRating(db, student, courseId, { stars: 4, comment: "Muy bueno" });
    expect(await db.course.findUniqueOrThrow({ where: { id: courseId } })).toMatchObject({ ratingAvg: 3, ratingCount: 2 });
    await s.saveRating(db, other, courseId, null);
    expect(await db.course.findUniqueOrThrow({ where: { id: courseId } })).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
    await expect(s.saveRating(db, teacher, courseId, { stars: 5, comment: "Yo" })).rejects.toThrow();
  });
});
