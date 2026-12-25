import { ON_SALE } from "@/modules/catalog/on-sale";
import type { Enrollment, Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit } from "@/modules/audit";
import { canUseAdmin, isActive, learnerAccess, type Actor } from "@/modules/auth/policy";
import { canEdit, RuleError } from "@/modules/authoring/service";
import { addNotice } from "@/modules/notices";
import { enrollmentOf, hasSubscription } from "./access";
import { attemptsLeft, creditSeconds, grade, newCode, progressOf, type GradedQuestion } from "./rules";

type Tx = Prisma.TransactionClient;
const NO_ACCESS = "No tienes acceso a esta clase.";

const courseRef = { id: true, slug: true, title: true, status: true, inSubscription: true, instructors: { select: { userId: true, isOwner: true } } } satisfies Prisma.CourseSelect;
const findLesson = (tx: Tx, id: string) => tx.lesson.findUnique({ where: { id }, include: { module: { select: { course: { select: courseRef } } } } });
type Found = NonNullable<Awaited<ReturnType<typeof findLesson>>>;

/** Bloquea la inscripción: las respuestas y avances simultáneos de una persona se procesan de a uno. */
async function asStudent<T>(db: PrismaClient, actor: Actor, lessonId: string, work: (tx: Tx, lesson: Found, enrollment: Enrollment) => Promise<T>) {
  return db.$transaction(async (tx) => {
    const lesson = await findLesson(tx, lessonId);
    if (!lesson?.isVisible) throw new RuleError("Esa clase ya no está disponible.");
    const course = lesson.module.course;
    await tx.$queryRaw`SELECT 1 FROM "Enrollment" WHERE "userId" = ${actor.id} AND "courseId" = ${course.id} FOR UPDATE`;
    const { enrollment, standing } = await enrollmentOf(tx, actor.id, course);
    if (!enrollment || learnerAccess(actor, { status: course.status, instructorIds: course.instructors.map((i) => i.userId) }, standing) !== "student") throw new RuleError(NO_ACCESS);
    return work(tx, lesson, enrollment);
  });
}

/* Inscripción */
/** Sin pago: el curso es gratuito o lo incluye la suscripción vigente. */
export async function enrollFree(db: PrismaClient, actor: Actor, courseId: string) {
  if (!isActive(actor)) throw new RuleError("Tu cuenta no está activa.");
  return db.$transaction(async (tx) => {
    const course = await tx.course.findUnique({ where: { id: courseId }, select: { ...courseRef, price: true } });
    if (!course || course.status !== "PUBLISHED") throw new RuleError("Este curso no admite inscripciones.");
    if (course.instructors.some((i) => i.userId === actor.id)) throw new RuleError("Enseñas este curso: ya puedes ver todas sus clases.");
    if (!(await tx.course.count({ where: { id: courseId, ...ON_SALE } }))) throw new RuleError("Este curso ya no admite alumnos nuevos.");
    const existing = await tx.enrollment.findUnique({ where: { userId_courseId: { userId: actor.id, courseId } } });
    if (existing?.status === "REVOKED") throw new RuleError("Se retiró tu acceso a este curso. Escribe a la administración para recuperarlo.");
    if (!existing || existing.source === "SUBSCRIPTION") {
      const source = course.price === 0 ? "FREE" : course.inSubscription && (await hasSubscription(tx, actor.id)) ? "SUBSCRIPTION" : null;
      if (!source) throw new RuleError("Este curso es de pago.");
      // Dos clics a la vez no fallan ni crean dos inscripciones.
      await tx.enrollment.createMany({ data: { userId: actor.id, courseId, source }, skipDuplicates: true });
      if (source === "FREE") await tx.enrollment.updateMany({ where: { userId: actor.id, courseId, source: "SUBSCRIPTION" }, data: { source } });
    }
    return course.slug;
  });
}

export async function enrollManually(db: PrismaClient, admin: Actor, userId: string, courseId: string) {
  if (!canUseAdmin(admin)) throw new RuleError("No tienes permiso para inscribir.");
  return db.$transaction(async (tx) => {
    const [user, course] = await Promise.all([tx.user.findUnique({ where: { id: userId } }), tx.course.findUnique({ where: { id: courseId }, select: courseRef })]);
    if (!user || user.status !== "ACTIVE") throw new RuleError("Esa cuenta no está activa.");
    if (!course || !["PUBLISHED", "ARCHIVED"].includes(course.status)) throw new RuleError("Elige un curso publicado o archivado.", "courseId");
    if (course.instructors.some((i) => i.userId === userId)) throw new RuleError("Esa persona enseña el curso y ya puede verlo.", "courseId");
    const key = { userId_courseId: { userId, courseId } };
    const existing = await tx.enrollment.findUnique({ where: key });
    if (existing?.status === "ACTIVE" && existing.source !== "SUBSCRIPTION") throw new RuleError("Ya está inscrita en ese curso.", "courseId");
    await tx.enrollment.upsert({ where: key, create: { userId, courseId, source: "MANUAL" }, update: { status: "ACTIVE", source: "MANUAL" } });
    await addNotice(tx, [userId], { title: `Ya tienes acceso a “${course.title}”`, href: `/aprender/${course.slug}` });
    await audit(tx, { actorId: admin.id, action: "enrollment.grant", targetType: "User", targetId: userId, detail: { name: user.name, course: course.title } });
  });
}

/** Retira el acceso y conserva el avance, por si se restablece. */
export async function revokeEnrollment(db: PrismaClient, admin: Actor, enrollmentId: string) {
  if (!canUseAdmin(admin)) throw new RuleError("No tienes permiso para retirar accesos.");
  await db.$transaction(async (tx) => {
    const found = await tx.enrollment.findUnique({ where: { id: enrollmentId }, include: { user: true, course: true } });
    if (!found || found.status !== "ACTIVE") throw new RuleError("Ese acceso ya no está activo.");
    await tx.enrollment.update({ where: { id: enrollmentId }, data: { status: "REVOKED" } });
    await audit(tx, { actorId: admin.id, action: "enrollment.revoke", targetType: "User", targetId: found.userId, detail: { name: found.user.name, course: found.course.title } });
  });
}

export async function setCertificateRevoked(db: PrismaClient, admin: Actor, id: string, revoked: boolean) {
  if (!canUseAdmin(admin)) throw new RuleError("No tienes permiso para cambiar certificados.");
  await db.$transaction(async (tx) => {
    const { count } = await tx.certificate.updateMany({ where: { id, revokedAt: revoked ? null : { not: null } }, data: { revokedAt: revoked ? new Date() : null } });
    if (!count) throw new RuleError("El certificado ya estaba en ese estado.");
    const c = await tx.certificate.findUniqueOrThrow({ where: { id } });
    await audit(tx, { actorId: admin.id, action: revoked ? "certificate.revoke" : "certificate.restore", targetType: "Certificate", targetId: id, detail: { name: c.studentName, course: c.courseTitle } });
  });
}

/* Avance */
const visibleLessons = (tx: Tx, courseId: string) =>
  tx.lesson.findMany({ where: { isVisible: true, module: { courseId } }, select: { id: true, isRequired: true, durationSec: true } });

export type Issued = { code: string; courseTitle: string } | null;

/** Emite el certificado la primera vez que todo lo obligatorio está terminado. */
async function issueIfComplete(tx: Tx, userId: string, courseId: string): Promise<Issued> {
  const enrollment = await tx.enrollment.findUniqueOrThrow({ where: { userId_courseId: { userId, courseId } } });
  if (enrollment.completedAt) return null;
  const lessons = await visibleLessons(tx, courseId);
  const done = await tx.lessonProgress.findMany({ where: { userId, completedAt: { not: null }, lessonId: { in: lessons.map((l) => l.id) } }, select: { lessonId: true } });
  if (!progressOf(lessons, new Set(done.map((d) => d.lessonId))).complete) return null;
  await tx.enrollment.update({ where: { id: enrollment.id }, data: { completedAt: new Date() } });
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } });
  const course = await tx.course.findUniqueOrThrow({ where: { id: courseId }, include: { instructors: { orderBy: { isOwner: "desc" }, include: { user: { select: { name: true } } } } } });
  const { code } = await tx.certificate.create({ data: { code: newCode(), userId, courseId, studentName: user.name, courseTitle: course.title, instructors: course.instructors.map((i) => i.user.name).join(" y "), durationSec: course.durationSec } });
  await addNotice(tx, [userId], { title: `Tu certificado de “${course.title}” está listo`, href: `/certificados/${code}` });
  return { code, courseTitle: course.title };
}

export const setLessonDone = (db: PrismaClient, actor: Actor, lessonId: string, done: boolean) =>
  asStudent(db, actor, lessonId, async (tx, lesson, enrollment) => {
    if (lesson.type === "QUIZ") throw new RuleError("Un cuestionario se completa al aprobarlo.");
    const key = { userId_lessonId: { userId: actor.id, lessonId } };
    const before = await tx.lessonProgress.findUnique({ where: key });
    const completedAt = done ? (before?.completedAt ?? new Date()) : null;
    await tx.lessonProgress.upsert({ where: key, create: { userId: actor.id, lessonId, completedAt }, update: { completedAt } });
    await tx.enrollment.update({ where: { id: enrollment.id }, data: { lastLessonId: lessonId, lastActivityAt: new Date() } });
    return done ? issueIfComplete(tx, actor.id, enrollment.courseId) : null;
  });

/** Si el curso cambió y lo que faltaba dejó de ser obligatorio, permite pedir el certificado. */
export async function claimCertificate(db: PrismaClient, actor: Actor, courseId: string) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Enrollment" WHERE "userId" = ${actor.id} AND "courseId" = ${courseId} FOR UPDATE`;
    if (!(await tx.enrollment.count({ where: { userId: actor.id, courseId, status: "ACTIVE" } }))) throw new RuleError("No estás en este curso.");
    const issued = await issueIfComplete(tx, actor.id, courseId);
    if (!issued) throw new RuleError("Todavía quedan clases por terminar.");
    return issued;
  });
}

/** Señal del reproductor: guarda la posición y acredita el tiempo visto. */
export const recordWatch = (db: PrismaClient, actor: Actor, input: { lessonId: string; position: number | null; seconds: number }, now = new Date()) =>
  asStudent(db, actor, input.lessonId, async (tx, lesson, enrollment) => {
    await tx.enrollment.update({ where: { id: enrollment.id }, data: { lastLessonId: lesson.id, lastActivityAt: now } });
    if (lesson.type !== "VIDEO" || input.position === null) return 0;
    const positionSec = lesson.durationSec ? Math.min(input.position, lesson.durationSec) : input.position;
    await tx.lessonProgress.upsert({ where: { userId_lessonId: { userId: actor.id, lessonId: lesson.id } }, create: { userId: actor.id, lessonId: lesson.id, positionSec }, update: { positionSec } });
    if (!input.seconds) return 0;
    // El tiempo es de la persona, no de cada curso: dos cursos abiertos a la vez no lo duplican.
    await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtext(${actor.id}))) AS l`;
    const last = await tx.watchTime.findFirst({ where: { userId: actor.id }, orderBy: { updatedAt: "desc" } });
    const seconds = creditSeconds(input.seconds, last?.updatedAt ?? null, now);
    if (!seconds) return 0;
    const key = { userId: actor.id, courseId: enrollment.courseId, date: new Date(now.toISOString().slice(0, 10)) };
    await tx.watchTime.upsert({ where: { userId_courseId_date: key }, create: { ...key, seconds, updatedAt: now }, update: { seconds: { increment: seconds }, updatedAt: now } });
    return seconds;
  });

/* Cuestionarios */
export const submitQuiz = (db: PrismaClient, actor: Actor, lessonId: string, answers: Record<string, string[]>) =>
  asStudent(db, actor, lessonId, async (tx, lesson, enrollment) => {
    const quiz = await tx.quiz.findUnique({ where: { lessonId }, include: { questions: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } } } });
    if (lesson.type !== "QUIZ" || !quiz?.questions.length) throw new RuleError("Este cuestionario no está disponible.");
    const sent = Object.keys(answers);
    if (sent.some((id) => !quiz.questions.some((q) => q.id === id))) throw new RuleError("El cuestionario cambió mientras respondías. Actualiza la página; este intento no se contó.");
    if (quiz.questions.some((q) => !answers[q.id]?.length)) throw new RuleError("Responde todas las preguntas antes de enviar.");
    const [used, grant, passedBefore] = await Promise.all([
      tx.quizAttempt.count({ where: { quizId: quiz.id, userId: actor.id } }),
      tx.quizGrant.findUnique({ where: { quizId_userId: { quizId: quiz.id, userId: actor.id } } }),
      tx.quizAttempt.count({ where: { quizId: quiz.id, userId: actor.id, passed: true } }),
    ]);
    if (passedBefore) throw new RuleError("Ya aprobaste este cuestionario.");
    if (attemptsLeft(quiz.maxAttempts, grant?.extra ?? 0, used) === 0) throw new RuleError("No te quedan intentos. Pide uno adicional en las preguntas de la clase.");
    const result = grade(quiz.questions, answers, quiz.passPct);
    await tx.quizAttempt.create({ data: { quizId: quiz.id, userId: actor.id, scorePct: result.scorePct, passed: result.passed, answers: result.graded satisfies GradedQuestion[] } });
    await tx.enrollment.update({ where: { id: enrollment.id }, data: { lastLessonId: lessonId, lastActivityAt: new Date() } });
    if (!result.passed) return { passed: false, issued: null as Issued };
    await tx.lessonProgress.upsert({ where: { userId_lessonId: { userId: actor.id, lessonId } }, create: { userId: actor.id, lessonId, completedAt: new Date() }, update: { completedAt: new Date() } });
    return { passed: true, issued: await issueIfComplete(tx, actor.id, enrollment.courseId) };
  });

export async function grantAttempt(db: PrismaClient, actor: Actor, lessonId: string, userId: string) {
  await db.$transaction(async (tx) => {
    const lesson = await findLesson(tx, lessonId);
    if (!lesson || !canEdit(actor, lesson.module.course)) throw new RuleError("No puedes cambiar este cuestionario.");
    const quiz = await tx.quiz.findUnique({ where: { lessonId } });
    if (!quiz?.maxAttempts) throw new RuleError("Este cuestionario no limita los intentos.");
    await tx.$queryRaw`SELECT 1 FROM "Quiz" WHERE "id" = ${quiz.id} FOR UPDATE`;
    const [used, grant, passed] = await Promise.all([
      tx.quizAttempt.count({ where: { quizId: quiz.id, userId } }),
      tx.quizGrant.findUnique({ where: { quizId_userId: { quizId: quiz.id, userId } } }),
      tx.quizAttempt.count({ where: { quizId: quiz.id, userId, passed: true } }),
    ]);
    // Conceder dos veces por un doble clic no debe dar dos intentos.
    if (passed || attemptsLeft(quiz.maxAttempts, grant?.extra ?? 0, used) !== 0) throw new RuleError("Todavía tiene intentos o ya lo aprobó.");
    await tx.quizGrant.upsert({ where: { quizId_userId: { quizId: quiz.id, userId } }, create: { quizId: quiz.id, userId, extra: used + 1 - quiz.maxAttempts }, update: { extra: used + 1 - quiz.maxAttempts } });
    await addNotice(tx, [userId], { title: `Tienes un intento más en “${lesson.title}”`, href: `/aprender/${lesson.module.course.slug}/${lessonId}` });
    await audit(tx, { actorId: actor.id, action: "quiz.grant", targetType: "Lesson", targetId: lessonId, detail: { name: lesson.title, user: userId } });
  });
}

/* Notas */
export const addNote = (db: PrismaClient, actor: Actor, lessonId: string, body: string, atSec: number | null) =>
  asStudent(db, actor, lessonId, async (tx, lesson) => {
    if ((await tx.note.count({ where: { userId: actor.id, lessonId } })) >= 200) throw new RuleError("Llegaste al límite de 200 notas en esta clase.");
    await tx.note.create({ data: { userId: actor.id, lessonId, body, atSec: lesson.type === "VIDEO" ? atSec : null } });
  });
export async function editNote(db: PrismaClient, actor: Actor, id: string, body: string | null) {
  const where = { id, userId: actor.id };
  const { count } = body === null ? await db.note.deleteMany({ where }) : await db.note.updateMany({ where, data: { body } });
  if (!count) throw new RuleError("Esa nota ya no existe.");
}

/* Preguntas */
/** Pregunta quien estudia el curso; quien lo enseña o administra puede leer y responder. */
export async function forumAccess(tx: Tx, actor: Actor, lessonId: string) {
  const lesson = await findLesson(tx, lessonId);
  if (!lesson) throw new RuleError("Esa clase ya no está disponible.");
  const course = lesson.module.course;
  const { standing } = await enrollmentOf(tx, actor.id, course);
  const access = learnerAccess(actor, { status: course.status, instructorIds: course.instructors.map((i) => i.userId) }, standing);
  const teaches = canEdit(actor, course);
  if (!access || (!teaches && !lesson.isVisible)) throw new RuleError(NO_ACCESS);
  return { lesson, course, teaches };
}

async function limitPosts(tx: Tx, userId: string) {
  const since = { gte: new Date(Date.now() - 10 * 60_000) };
  const n = (await tx.thread.count({ where: { userId, createdAt: since } })) + (await tx.reply.count({ where: { userId, createdAt: since } }));
  if (n >= 20) throw new RuleError("Publicaste mucho en poco tiempo. Espera unos minutos.");
}

const mailable = (tx: Tx, ids: string[]) => tx.user.findMany({ where: { id: { in: ids }, status: "ACTIVE", emailNotices: true }, select: { email: true } }).then((u) => u.map((x) => x.email));

export async function ask(db: PrismaClient, actor: Actor, lessonId: string, title: string, body: string) {
  return db.$transaction(async (tx) => {
    const { lesson, course, teaches } = await forumAccess(tx, actor, lessonId);
    await limitPosts(tx, actor.id);
    const { id } = await tx.thread.create({ data: { lessonId, userId: actor.id, title, body, answered: teaches } });
    const href = `/aprender/${course.slug}/${lessonId}#pregunta-${id}`;
    const to = course.instructors.map((i) => i.userId).filter((u) => u !== actor.id);
    await addNotice(tx, to, { title: `Nueva pregunta en “${lesson.title}”`, body: title, href });
    return { id, href, emails: await mailable(tx, to), lesson: lesson.title };
  });
}

export async function answer(db: PrismaClient, actor: Actor, threadId: string, body: string) {
  return db.$transaction(async (tx) => {
    const thread = await tx.thread.findUnique({ where: { id: threadId } });
    if (!thread) throw new RuleError("Esa pregunta ya no existe.");
    const { course, teaches } = await forumAccess(tx, actor, thread.lessonId);
    if (thread.status === "HIDDEN" && !teaches) throw new RuleError("Esa pregunta ya no existe.");
    await limitPosts(tx, actor.id);
    await tx.reply.create({ data: { threadId, userId: actor.id, body, isInstructor: teaches } });
    // Si quien preguntó vuelve a escribir, la pregunta regresa a la bandeja del instructor.
    if (teaches) await tx.thread.update({ where: { id: threadId }, data: { answered: true } });
    else if (thread.userId === actor.id) await tx.thread.update({ where: { id: threadId }, data: { answered: false, resolved: false } });
    const href = `/aprender/${course.slug}/${thread.lessonId}#pregunta-${threadId}`;
    const to = actor.id === thread.userId ? course.instructors.map((i) => i.userId).filter((u) => u !== actor.id) : [thread.userId];
    await addNotice(tx, to, { title: actor.id === thread.userId ? `Hay una respuesta en “${thread.title}”` : `Respondieron tu pregunta “${thread.title}”`, body, href });
    return { href, emails: await mailable(tx, to), title: thread.title };
  });
}

const KEPT = "Lo ocultó la administración. Escríbele si crees que fue un error.";
export type ThreadChange = "resolve" | "reopen" | "hide" | "show" | "delete";
export async function changeThread(db: PrismaClient, actor: Actor, threadId: string, change: ThreadChange) {
  await db.$transaction(async (tx) => {
    const thread = await tx.thread.findUnique({ where: { id: threadId } });
    if (!thread) throw new RuleError("Esa pregunta ya no existe.");
    const { teaches } = await forumAccess(tx, actor, thread.lessonId);
    const mine = thread.userId === actor.id;
    if (change === "hide" || change === "show" ? !teaches : change === "delete" ? !mine : !mine && !teaches) throw new RuleError("No puedes hacer este cambio.");
    if (change === "show" && thread.hiddenByAdmin && !canUseAdmin(actor)) throw new RuleError(KEPT);
    if (change === "delete") {
      if (await tx.reply.count({ where: { threadId } })) throw new RuleError("Ya tiene respuestas: márcala como resuelta.");
      await tx.thread.delete({ where: { id: threadId } });
      return;
    }
    await tx.thread.update({ where: { id: threadId }, data: { resolve: { resolved: true }, reopen: { resolved: false }, hide: { status: "HIDDEN" as const, hiddenByAdmin: thread.hiddenByAdmin || canUseAdmin(actor) }, show: { status: "VISIBLE" as const, hiddenByAdmin: false } }[change] });
    if (change === "hide" || change === "show") await audit(tx, { actorId: actor.id, action: `thread.${change}`, targetType: "Thread", targetId: threadId, detail: { name: thread.title } });
  });
}

export async function changeReply(db: PrismaClient, actor: Actor, replyId: string, change: "hide" | "show" | "delete") {
  await db.$transaction(async (tx) => {
    const reply = await tx.reply.findUnique({ where: { id: replyId }, include: { thread: true } });
    if (!reply) throw new RuleError("Esa respuesta ya no existe.");
    const { teaches } = await forumAccess(tx, actor, reply.thread.lessonId);
    if (change === "delete" ? reply.userId !== actor.id : !teaches) throw new RuleError("No puedes hacer este cambio.");
    if (change === "show" && reply.hiddenByAdmin && !canUseAdmin(actor)) throw new RuleError(KEPT);
    if (change === "delete") await tx.reply.delete({ where: { id: replyId } });
    else {
      await tx.reply.update({ where: { id: replyId }, data: change === "hide" ? { status: "HIDDEN", hiddenByAdmin: reply.hiddenByAdmin || canUseAdmin(actor) } : { status: "VISIBLE", hiddenByAdmin: false } });
      await audit(tx, { actorId: actor.id, action: `reply.${change}`, targetType: "Reply", targetId: replyId, detail: { name: reply.thread.title } });
    }
  });
}

/* Reseñas */
/** La valoración pública cuenta solo reseñas visibles. */
export async function refreshRating(tx: Prisma.TransactionClient, courseId: string) {
  await tx.$queryRaw`SELECT 1 FROM "Course" WHERE "id" = ${courseId} FOR UPDATE`;
  const { _avg, _count } = await tx.rating.aggregate({ where: { courseId, status: "VISIBLE" }, _avg: { stars: true }, _count: true });
  await tx.course.update({ where: { id: courseId }, data: { ratingAvg: _avg.stars ?? 0, ratingCount: _count } });
}
export async function saveRating(db: PrismaClient, actor: Actor, courseId: string, input: { stars: number; comment: string } | null) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Course" WHERE "id" = ${courseId} FOR UPDATE`;
    const course = await tx.course.findUnique({ where: { id: courseId }, select: courseRef });
    const standing = course && (await enrollmentOf(tx, actor.id, course)).standing;
    if (!course || standing !== "ACTIVE" || !isActive(actor)) throw new RuleError("Solo puedes reseñar un curso en el que estás.");
    if (actor.role === "ADMIN" || course.instructors.some((i) => i.userId === actor.id)) throw new RuleError("No puedes reseñar este curso.");
    const key = { userId_courseId: { userId: actor.id, courseId } };
    // Borrarla y escribir otra saltaría la moderación.
    if ((await tx.rating.findUnique({ where: key }))?.status === "HIDDEN") throw new RuleError(KEPT);
    if (input) await tx.rating.upsert({ where: key, create: { userId: actor.id, courseId, ...input }, update: input });
    else await tx.rating.deleteMany({ where: { userId: actor.id, courseId } });
    await refreshRating(tx, courseId);
  });
}
