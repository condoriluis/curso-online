import type { z } from "zod";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit } from "@/modules/audit";
import { canTeach, canUseAdmin, isActive, type Actor } from "@/modules/auth/policy";
import { normalize, slugify } from "@/modules/catalog/filters";
import { canMove, isApproved, isReady, lessonProblem, LIMITS, requirements, sameStructure, type CourseShape, type Status } from "./rules";
import { addNotice } from "@/modules/notices";
import type * as S from "./schemas";

export class RuleError extends Error {
  constructor(message: string, public field?: string) { super(message); }
}
type Tx = Prisma.TransactionClient;
type In<T extends z.ZodType> = z.output<T>;

export const courseTree = {
  instructors: { orderBy: { isOwner: "desc" }, include: { user: { select: { id: true, name: true, email: true } } } },
  modules: {
    orderBy: { position: "asc" },
    include: { lessons: { orderBy: { position: "asc" }, include: { _count: { select: { resources: true } }, quiz: { select: { _count: { select: { questions: true } } } } } } },
  },
} satisfies Prisma.CourseInclude;
export type CourseTree = Prisma.CourseGetPayload<{ include: typeof courseTree }>;

export const shape = (c: CourseTree): CourseShape => ({
  subtitle: c.subtitle, description: c.description, outcomes: c.outcomes,
  modules: c.modules.map((m) => ({
    title: m.title,
    lessons: m.lessons.map((l) => ({ title: l.title, type: l.type, content: l.content, isVisible: l.isVisible, videoId: l.videoId, resourceCount: l._count.resources, questionCount: l.quiz?._count.questions ?? 0 })),
  })),
});

type Members = { instructors: { userId: string; isOwner: boolean }[] };
export const canEdit = (a: Actor | null, c: Members) => canUseAdmin(a) || (canTeach(a) && c.instructors.some((i) => i.userId === a!.id));
/** Precio, reparto y archivado: solo el titular o un administrador. */
export const canManage = (a: Actor | null, c: Members) => canUseAdmin(a) || (canTeach(a) && c.instructors.some((i) => i.isOwner && i.userId === a!.id));

const load = (tx: Tx, id: string) => tx.course.findUniqueOrThrow({ where: { id }, include: courseTree });

type Options = { manage?: boolean; whileInReview?: boolean };

/**
 * Bloquea el curso, comprueba el permiso, aplica el cambio y vuelve a calcular sus datos derivados.
 * Si un curso publicado quedara incompleto, se revierte todo.
 */
export async function change<T>(db: PrismaClient, actor: Actor, courseId: string, options: Options, run: (tx: Tx, course: CourseTree) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Course" WHERE "id" = ${courseId} FOR UPDATE`;
    const course = await tx.course.findUnique({ where: { id: courseId }, include: courseTree });
    if (!course || !canEdit(actor, course)) throw new RuleError("No encontramos ese curso o no puedes editarlo.");
    if (options.manage && !canManage(actor, course)) throw new RuleError("Solo el instructor titular puede hacer este cambio.");
    if (course.status === "IN_REVIEW" && !options.whileInReview) throw new RuleError("El curso está en revisión. Retíralo de la revisión para editarlo.");
    const result = await run(tx, course);
    await refresh(tx, courseId, true);
    return result;
  }, { timeout: 15_000 });
}

/** Recalcula búsqueda, duración y número de clases. Con `protect`, rechaza dejar incompleto un curso publicado. */
export async function refresh(tx: Tx, courseId: string, protect = false) {
  const c = await tx.course.findUnique({ where: { id: courseId }, include: { ...courseTree, category: { include: { parent: true } } } });
  if (!c) return;
  if (protect && isApproved(c.status)) {
    const missing = requirements(shape(c)).find((r) => !r.ok);
    if (missing) throw new RuleError(`El curso está publicado y debe seguir completo. Falta: ${missing.label.toLowerCase()}${missing.detail ? ` (${missing.detail})` : ""}.`);
  }
  const visible = c.modules.flatMap((m) => m.lessons).filter((l) => l.isVisible);
  await tx.course.update({
    where: { id: courseId },
    data: {
      searchText: normalize([c.title, c.subtitle, c.category.name, c.category.parent?.name ?? "", ...c.instructors.map((i) => i.user.name)].join(" ")),
      lessonCount: visible.length,
      durationSec: visible.reduce((s, l) => s + l.durationSec, 0),
    },
  });
}

async function freeSlug(tx: Tx, title: string, courseId: string) {
  const base = slugify(title) || "curso";
  const taken = await tx.course.count({ where: { slug: base, id: { not: courseId } } });
  return taken ? `${base}-${courseId.slice(-6)}` : base;
}

export async function createCourse(db: PrismaClient, actor: Actor, input: In<typeof S.newCourse>) {
  if (!canTeach(actor)) throw new RuleError("Necesitas ser instructor para crear cursos.");
  return db.$transaction(async (tx) => {
    if (!(await tx.category.count({ where: { id: input.categoryId } }))) throw new RuleError("Elige una categoría.", "categoryId");
    const { id } = await tx.course.create({
      data: { slug: crypto.randomUUID(), title: input.title, subtitle: "", description: "", level: "BEGINNER", price: 0, categoryId: input.categoryId, instructors: { create: { userId: actor.id, isOwner: true, sharePct: 100 } }, modules: { create: { title: "Primer módulo", position: 0 } } },
    });
    await tx.course.update({ where: { id }, data: { slug: await freeSlug(tx, input.title, id) } });
    await refresh(tx, id);
    return id;
  });
}

/** Abre, conserva o cancela la revisión de título y precio de un curso ya aprobado. */
async function syncPending(tx: Tx, actor: Actor, courseId: string, before: { pendingTitle: string | null; pendingPrice: number | null }) {
  const c = await tx.course.findUniqueOrThrow({ where: { id: courseId } });
  const open = await tx.courseReview.findFirst({ where: { courseId, status: "PENDING" } });
  if (c.pendingTitle === null && c.pendingPrice === null) {
    if (open) await tx.courseReview.update({ where: { id: open.id }, data: { status: "WITHDRAWN" } });
    return false;
  }
  if (open && c.pendingTitle === before.pendingTitle && c.pendingPrice === before.pendingPrice) return true;
  // Otro valor es otra revisión: así nadie aprueba algo distinto de lo que tiene en pantalla.
  if (open) await tx.courseReview.update({ where: { id: open.id }, data: { status: "WITHDRAWN" } });
  await tx.courseReview.create({ data: { courseId, isChange: true, submittedBy: actor.id } });
  return true;
}

export const updateDetails = (db: PrismaClient, actor: Actor, id: string, input: In<typeof S.details>) =>
  change(db, actor, id, {}, async (tx, c) => {
    if (!(await tx.category.count({ where: { id: input.categoryId } }))) throw new RuleError("Elige una categoría.", "categoryId");
    const { title, ...rest } = input;
    if (isApproved(c.status)) {
      await tx.course.update({ where: { id }, data: { ...rest, pendingTitle: title === c.title ? null : title } });
      return { pending: await syncPending(tx, actor, id, c) };
    }
    await tx.course.update({ where: { id }, data: { ...rest, title, slug: await freeSlug(tx, title, id) } });
    return { pending: false };
  });

export const updatePrice = (db: PrismaClient, actor: Actor, id: string, input: In<typeof S.price>) =>
  change(db, actor, id, { manage: true }, async (tx, c) => {
    if (isApproved(c.status)) {
      await tx.course.update({ where: { id }, data: { inSubscription: input.inSubscription, pendingPrice: input.price === c.price ? null : input.price } });
      return { pending: await syncPending(tx, actor, id, c) };
    }
    await tx.course.update({ where: { id }, data: input });
    return { pending: false };
  });

/* Temario */
export const addModule = (db: PrismaClient, actor: Actor, id: string, title: string) =>
  change(db, actor, id, {}, async (tx, c) => {
    if (c.modules.length >= LIMITS.modules) throw new RuleError(`Un curso admite hasta ${LIMITS.modules} módulos.`);
    return (await tx.module.create({ data: { courseId: id, title, position: Math.max(-1, ...c.modules.map((m) => m.position)) + 1 } })).id;
  });

const moduleOf = (c: CourseTree, moduleId: string) => c.modules.find((m) => m.id === moduleId) ?? fail("Ese módulo ya no existe. Actualiza la página.");
const lessonOf = (c: CourseTree, lessonId: string) => c.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId) ?? fail("Esa clase ya no existe. Actualiza la página.");
function fail(message: string): never { throw new RuleError(message); }

export const renameModule = (db: PrismaClient, actor: Actor, id: string, moduleId: string, title: string) =>
  change(db, actor, id, {}, async (tx, c) => { await tx.module.update({ where: { id: moduleOf(c, moduleId).id }, data: { title } }); });

export const deleteModule = (db: PrismaClient, actor: Actor, id: string, moduleId: string) =>
  change(db, actor, id, {}, async (tx, c) => {
    if (moduleOf(c, moduleId).lessons.length) throw new RuleError("Primero mueve o elimina las clases de este módulo.");
    await tx.module.delete({ where: { id: moduleId } });
  });

export const addLesson = (db: PrismaClient, actor: Actor, id: string, moduleId: string, input: In<typeof S.newLesson>) =>
  change(db, actor, id, {}, async (tx, c) => {
    const m = moduleOf(c, moduleId);
    if (m.lessons.length >= LIMITS.lessonsPerModule) throw new RuleError(`Un módulo admite hasta ${LIMITS.lessonsPerModule} clases.`);
    // En un curso ya aprobado la clase nace oculta, para no mostrarla a medio hacer.
    const row = await tx.lesson.create({ data: { moduleId, ...input, isVisible: !isApproved(c.status), position: Math.max(-1, ...m.lessons.map((l) => l.position)) + 1, ...(input.type === "QUIZ" && { quiz: { create: {} } }) } });
    return row.id;
  });

export const updateLesson = (db: PrismaClient, actor: Actor, id: string, lessonId: string, input: In<typeof S.lesson>) =>
  change(db, actor, id, {}, async (tx, c) => {
    const l = lessonOf(c, lessonId);
    const { minutes, ...data } = input;
    if (isApproved(c.status) && input.isVisible) {
      const problem = lessonProblem({ ...l, ...data, resourceCount: l._count.resources, questionCount: l.quiz?._count.questions ?? 0 });
      if (problem) throw new RuleError(`No se puede mostrar todavía: ${problem}.`, "isVisible");
    }
    // La duración de un video sale del archivo, no del formulario.
    const durationSec = l.type === "VIDEO" ? l.durationSec : Math.round(minutes * 60);
    await tx.lesson.update({ where: { id: lessonId }, data: { ...data, durationSec } });
  });

export const saveOrder = (db: PrismaClient, actor: Actor, id: string, next: In<typeof S.order>) =>
  change(db, actor, id, {}, async (tx, c) => {
    if (!sameStructure(c.modules, next)) throw new RuleError("El temario cambió mientras lo ordenabas. Actualiza la página.");
    for (const [position, m] of next.entries()) {
      await tx.module.update({ where: { id: m.id }, data: { position } });
      for (const [i, lessonId] of m.lessons.entries()) await tx.lesson.update({ where: { id: lessonId }, data: { moduleId: m.id, position: i } });
    }
  });

/** Devuelve los archivos que quedaron sin uso, para borrarlos del disco tras confirmar. */
async function dropAssets(tx: Tx, ids: (string | null | undefined)[]) {
  const list = ids.filter((x): x is string => Boolean(x));
  await tx.asset.deleteMany({ where: { id: { in: list } } });
  return list;
}

export const deleteLesson = (db: PrismaClient, actor: Actor, id: string, lessonId: string) =>
  change(db, actor, id, {}, async (tx, c) => {
    const l = lessonOf(c, lessonId);
    const resources = await tx.lessonResource.findMany({ where: { lessonId } });
    await tx.lesson.delete({ where: { id: lessonId } });
    return dropAssets(tx, [l.videoId, l.captionsId, ...resources.map((r) => r.assetId)]);
  });

export const saveQuiz = (db: PrismaClient, actor: Actor, id: string, lessonId: string, input: In<typeof S.quiz>) =>
  change(db, actor, id, {}, async (tx, c) => {
    if (lessonOf(c, lessonId).type !== "QUIZ") throw new RuleError("Esta clase no es un cuestionario.");
    const { questions, ...settings } = input;
    const quiz = await tx.quiz.upsert({ where: { lessonId }, create: { lessonId, ...settings }, update: settings });
    await tx.question.deleteMany({ where: { quizId: quiz.id } });
    for (const [position, q] of questions.entries())
      await tx.question.create({ data: { quizId: quiz.id, text: q.text, explanation: q.explanation, position, options: { create: q.options.map((o, i) => ({ ...o, position: i })) } } });
  });

/* Archivos */
export type Slot = { kind: "cover" } | { kind: "trailer" } | { kind: "video"; lessonId: string; durationSec: number } | { kind: "resource" | "captions"; lessonId: string };
export type NewAsset = { id: string; name: string; mime: string; size: number };

export const attachAsset = (db: PrismaClient, actor: Actor, id: string, slot: Slot, file: NewAsset) =>
  change(db, actor, id, {}, async (tx, c) => {
    const kind = slot.kind === "cover" ? "IMAGE" : slot.kind === "resource" || slot.kind === "captions" ? "FILE" : "VIDEO";
    await tx.asset.create({ data: { ...file, kind, courseId: id, ownerId: actor.id } });
    if (slot.kind === "cover") { await tx.course.update({ where: { id }, data: { coverId: file.id } }); return dropAssets(tx, [c.coverId]); }
    if (slot.kind === "trailer") { await tx.course.update({ where: { id }, data: { trailerId: file.id } }); return dropAssets(tx, [c.trailerId]); }
    const l = lessonOf(c, slot.lessonId);
    if (slot.kind === "resource") {
      if (l._count.resources >= 20) throw new RuleError("Una clase admite hasta 20 archivos.");
      await tx.lessonResource.create({ data: { lessonId: l.id, assetId: file.id } });
      return [];
    }
    if (l.type !== "VIDEO") throw new RuleError("Esta clase no es de video.");
    if (slot.kind === "captions") {
      await tx.lesson.update({ where: { id: l.id }, data: { captionsId: file.id } });
      return dropAssets(tx, [l.captionsId]);
    }
    await tx.lesson.update({ where: { id: l.id }, data: { videoId: file.id, durationSec: slot.kind === "video" ? slot.durationSec : 0 } });
    return dropAssets(tx, [l.videoId]);
  });

export const removeAsset = (db: PrismaClient, actor: Actor, id: string, assetId: string) =>
  change(db, actor, id, {}, async (tx) => {
    if (!(await tx.asset.count({ where: { id: assetId, courseId: id } }))) throw new RuleError("Ese archivo ya no existe.");
    await tx.lesson.updateMany({ where: { videoId: assetId }, data: { durationSec: 0 } });
    return dropAssets(tx, [assetId]);
  });

/* Publicación */
const move = (from: Status, to: Status, message: string) => { if (!canMove(from, to)) throw new RuleError(message); };

export const submit = (db: PrismaClient, actor: Actor, id: string, note: string) =>
  change(db, actor, id, {}, async (tx, c) => {
    move(c.status, "IN_REVIEW", "Este curso no se puede enviar a revisión en su estado actual.");
    if (!isReady(shape(c))) throw new RuleError("Completa los requisitos antes de enviarlo.");
    await tx.course.update({ where: { id }, data: { status: "IN_REVIEW" } });
    await tx.courseReview.create({ data: { courseId: id, note, submittedBy: actor.id } });
    await audit(tx, { actorId: actor.id, action: "course.submit", targetType: "Course", targetId: id });
  });

export const withdraw = (db: PrismaClient, actor: Actor, id: string) =>
  change(db, actor, id, { whileInReview: true }, async (tx, c) => {
    const review = await tx.courseReview.findFirst({ where: { courseId: id, status: "PENDING" } });
    if (!review) throw new RuleError("Este curso ya no está en revisión.");
    await tx.courseReview.update({ where: { id: review.id }, data: { status: "WITHDRAWN" } });
    if (review.isChange) await tx.course.update({ where: { id }, data: { pendingTitle: null, pendingPrice: null } });
    else { move(c.status, "DRAFT", "Este curso ya no está en revisión."); await tx.course.update({ where: { id }, data: { status: "DRAFT" } }); }
    await audit(tx, { actorId: actor.id, action: "course.withdraw", targetType: "Course", targetId: id });
  });

export const setArchived = (db: PrismaClient, actor: Actor, id: string, archived: boolean) =>
  change(db, actor, id, { manage: true }, async (tx, c) => {
    const to = archived ? "ARCHIVED" : "PUBLISHED";
    // Publicar por primera vez siempre pasa por revisión, nunca por aquí.
    if (!isApproved(c.status)) throw new RuleError("Solo se archivan cursos publicados.");
    move(c.status, to, archived ? "Este curso ya está archivado." : "Este curso ya está publicado.");
    await tx.course.update({ where: { id }, data: { status: to, ...(archived && { featured: false }) } });
    await audit(tx, { actorId: actor.id, action: archived ? "course.archive" : "course.restore", targetType: "Course", targetId: id });
  });

export const deleteDraft = (db: PrismaClient, actor: Actor, id: string) =>
  change(db, actor, id, { manage: true }, async (tx, c) => {
    if (c.publishedAt || isApproved(c.status)) throw new RuleError("Un curso que ya se publicó se archiva; no se elimina.");
    const files = await tx.asset.findMany({ where: { courseId: id }, select: { id: true } });
    await audit(tx, { actorId: actor.id, action: "course.delete", targetType: "Course", targetId: id, detail: { name: c.title } });
    await tx.course.delete({ where: { id } });
    return files.map((f) => f.id);
  });

export async function decide(db: PrismaClient, actor: Actor, input: In<typeof S.decision>) {
  if (!canUseAdmin(actor)) throw new RuleError("No tienes permiso para revisar cursos.");
  if (!input.approve && input.comments.length < 10) throw new RuleError("Explica qué debe corregirse.", "comments");
  const found = await db.courseReview.findUnique({ where: { id: input.reviewId }, select: { courseId: true } });
  if (!found) throw new RuleError("Esa revisión ya no existe.");
  return change(db, actor, found.courseId, { whileInReview: true }, async (tx, c) => {
    const review = await tx.courseReview.findUniqueOrThrow({ where: { id: input.reviewId } });
    if (review.status !== "PENDING") throw new RuleError("Esta revisión ya se resolvió o se retiró. Actualiza la página.");
    await tx.courseReview.update({ where: { id: review.id }, data: { status: input.approve ? "APPROVED" : "RETURNED", comments: input.comments, reviewedBy: actor.id, reviewedAt: new Date() } });
    if (review.isChange) {
      await tx.course.update({ where: { id: c.id }, data: { pendingTitle: null, pendingPrice: null, ...(input.approve && { title: c.pendingTitle ?? c.title, price: c.pendingPrice ?? c.price }) } });
    } else {
      const to = input.approve ? "PUBLISHED" : "RETURNED";
      move(c.status, to, "Este curso ya no está en revisión.");
      await tx.course.update({ where: { id: c.id }, data: { status: to, ...(input.approve && { publishedAt: c.publishedAt ?? new Date() }) } });
    }
    await audit(tx, { actorId: actor.id, action: input.approve ? "course.approve" : "course.return", targetType: "Course", targetId: c.id, detail: { isChange: review.isChange, comments: input.comments } });
    await addNotice(tx, c.instructors.map((i) => i.userId), { title: `${input.approve ? "Aprobaron" : "Devolvieron"} ${review.isChange ? "los cambios de " : ""}“${c.title}”`, body: input.comments, href: `/instructor/cursos/${c.id}/revision` });
    return { courseId: c.id, title: c.title, slug: c.slug, isChange: review.isChange, emails: c.instructors.map((i) => i.user.email) };
  });
}

/** Copia textos, temario y cuestionarios. Los archivos no se duplican. */
export async function duplicate(db: PrismaClient, actor: Actor, id: string) {
  if (!canTeach(actor)) throw new RuleError("Necesitas ser instructor para crear cursos.");
  return db.$transaction(async (tx) => {
    const c = await load(tx, id).catch(() => fail("No encontramos ese curso."));
    if (!canEdit(actor, c)) throw new RuleError("No encontramos ese curso o no puedes editarlo.");
    const title = `${c.title.slice(0, 110)} (copia)`;
    const copy = await tx.course.create({ data: { slug: crypto.randomUUID(), title, subtitle: c.subtitle, description: c.description, level: c.level, demoUrl: c.demoUrl, outcomes: c.outcomes, requirements: c.requirements, price: c.price, currency: c.currency, inSubscription: c.inSubscription, categoryId: c.categoryId, instructors: { create: { userId: actor.id, isOwner: true, sharePct: 100 } } } });
    for (const m of c.modules) {
      const created = await tx.module.create({ data: { courseId: copy.id, title: m.title, position: m.position } });
      for (const l of m.lessons) {
        const quiz = l.type === "QUIZ" ? await tx.quiz.findUnique({ where: { lessonId: l.id }, include: { questions: { include: { options: true } } } }) : null;
        await tx.lesson.create({ data: {
          moduleId: created.id, type: l.type, title: l.title, content: l.content, durationSec: l.type === "VIDEO" ? 0 : l.durationSec, isPreview: l.isPreview, isRequired: l.isRequired, isVisible: l.isVisible, position: l.position,
          ...(l.type === "QUIZ" && { quiz: { create: { passPct: quiz?.passPct, maxAttempts: quiz?.maxAttempts, shuffle: quiz?.shuffle, questions: { create: (quiz?.questions ?? []).map((q) => ({ text: q.text, explanation: q.explanation, position: q.position, options: { create: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, position: o.position })) } })) } } } }),
        } });
      }
    }
    await tx.course.update({ where: { id: copy.id }, data: { slug: await freeSlug(tx, title, copy.id) } });
    await refresh(tx, copy.id);
    return copy.id;
  }, { timeout: 30_000 });
}

/** Crea un borrador completo a partir de archivos. No reemplaza un curso que ya existe. */
export async function importCourse(db: PrismaClient, actor: Actor, input: In<typeof S.courseFile>) {
  if (!canTeach(actor)) throw new RuleError("Necesitas ser instructor para crear cursos.");
  return db.$transaction(async (tx) => {
    const { modules, category, ...sheet } = input;
    const found = await tx.category.findFirst({ where: { name: { equals: category, mode: "insensitive" } } });
    if (!found) throw new RuleError(`No existe la categoría “${category}”. Créala en Administrar, Categorías.`);
    if (await tx.course.count({ where: { title: sheet.title, instructors: { some: { userId: actor.id } } } })) throw new RuleError(`Ya tienes un curso llamado “${sheet.title}”. Cámbiale el título o elimina el borrador.`);
    const { id } = await tx.course.create({ data: { ...sheet, slug: crypto.randomUUID(), categoryId: found.id, instructors: { create: { userId: actor.id, isOwner: true, sharePct: 100 } } } });
    for (const [position, m] of modules.entries()) {
      const created = await tx.module.create({ data: { courseId: id, title: m.title, position } });
      for (const [i, { minutes, questions, ...l }] of m.lessons.entries())
        await tx.lesson.create({ data: {
          ...l, moduleId: created.id, position: i, durationSec: Math.round(minutes * 60),
          ...(l.type === "QUIZ" && { quiz: { create: { questions: { create: questions.map((q, n) => ({ ...q, position: n, options: { create: q.options.map((o, k) => ({ ...o, position: k })) } })) } } } }),
        } });
    }
    await tx.course.update({ where: { id }, data: { slug: await freeSlug(tx, sheet.title, id) } });
    await refresh(tx, id);
    await audit(tx, { actorId: actor.id, action: "course.import", targetType: "Course", targetId: id, detail: { name: sheet.title } });
    return id;
  }, { timeout: 60_000 });
}

/* Instructores */
export const invite = (db: PrismaClient, actor: Actor, id: string, input: In<typeof S.invitation>) =>
  change(db, actor, id, { manage: true }, async (tx, c) => {
    const guest = await tx.user.findUnique({ where: { email: input.email }, include: { instructor: true } });
    if (!guest || guest.status !== "ACTIVE" || guest.instructor?.status !== "ACTIVE") throw new RuleError("No hay un instructor activo con ese correo.", "email");
    const member = c.instructors.find((i) => i.userId === guest.id);
    if (member?.isOwner) throw new RuleError("Esa persona es la titular del curso.", "email");
    if (member?.sharePct === input.sharePct) throw new RuleError("Ya tiene ese porcentaje.", "sharePct");
    const open = await tx.courseInvitation.findMany({ where: { courseId: id, status: "PENDING" } });
    if (open.some((i) => i.userId === guest.id)) throw new RuleError("Ya tiene una invitación pendiente en este curso.", "email");
    if (!member && c.instructors.length + open.length >= LIMITS.instructors) throw new RuleError(`Un curso admite hasta ${LIMITS.instructors} instructores.`);
    const owner = c.instructors.find((i) => i.isOwner)!;
    if (input.sharePct > owner.sharePct + (member?.sharePct ?? 0)) throw new RuleError(`El titular solo puede ceder hasta ${owner.sharePct + (member?.sharePct ?? 0)} %.`, "sharePct");
    await tx.courseInvitation.create({ data: { courseId: id, userId: guest.id, sharePct: input.sharePct } });
    await audit(tx, { actorId: actor.id, action: "course.invite", targetType: "Course", targetId: id, detail: { user: guest.id, sharePct: input.sharePct } });
    await addNotice(tx, [guest.id], { title: `Te invitaron a enseñar en “${c.title}”`, href: "/instructor" });
    return { email: guest.email, title: c.title };
  });

export async function respond(db: PrismaClient, actor: Actor, invitationId: string, accept: boolean) {
  if (!isActive(actor)) throw new RuleError("Tu cuenta no está activa.");
  await db.$transaction(async (tx) => {
    const found = await tx.courseInvitation.findFirst({ where: { id: invitationId, userId: actor.id } });
    if (!found) throw new RuleError("Esa invitación ya no existe.");
    await tx.$queryRaw`SELECT 1 FROM "Course" WHERE "id" = ${found.courseId} FOR UPDATE`;
    const { count } = await tx.courseInvitation.updateMany({ where: { id: invitationId, status: "PENDING" }, data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() } });
    if (!count) throw new RuleError("Esa invitación ya no está pendiente.");
    if (accept) {
      if (!canTeach(actor)) throw new RuleError("Necesitas ser instructor para aceptar.");
      const members = await tx.courseInstructor.findMany({ where: { courseId: found.courseId } });
      const owner = members.find((m) => m.isOwner)!;
      const previous = members.find((m) => m.userId === actor.id)?.sharePct ?? 0;
      const left = owner.sharePct + previous - found.sharePct;
      if (left < 0) throw new RuleError("El reparto del curso cambió. Pide una invitación nueva al titular.");
      await tx.courseInstructor.upsert({ where: { courseId_userId: { courseId: found.courseId, userId: actor.id } }, create: { courseId: found.courseId, userId: actor.id, sharePct: found.sharePct }, update: { sharePct: found.sharePct } });
      await tx.courseInstructor.update({ where: { courseId_userId: { courseId: found.courseId, userId: owner.userId } }, data: { sharePct: left } });
      await refresh(tx, found.courseId);
    }
    await audit(tx, { actorId: actor.id, action: accept ? "course.join" : "course.decline", targetType: "Course", targetId: found.courseId, detail: { sharePct: found.sharePct } });
  });
}

export const cancelInvitation = (db: PrismaClient, actor: Actor, id: string, invitationId: string) =>
  change(db, actor, id, { manage: true, whileInReview: true }, async (tx) => {
    const { count } = await tx.courseInvitation.updateMany({ where: { id: invitationId, courseId: id, status: "PENDING" }, data: { status: "CANCELLED", respondedAt: new Date() } });
    if (!count) throw new RuleError("Esa invitación ya no está pendiente.");
  });

/** El titular quita a un coinstructor, o el coinstructor se retira. Su parte vuelve al titular. */
export const removeInstructor = (db: PrismaClient, actor: Actor, id: string, userId: string) =>
  change(db, actor, id, {}, async (tx, c) => {
    if (userId !== actor.id && !canManage(actor, c)) throw new RuleError("Solo el titular puede quitar a otra persona.");
    const member = c.instructors.find((i) => i.userId === userId);
    if (!member) throw new RuleError("Esa persona ya no está en el curso.");
    if (member.isOwner) throw new RuleError("El titular no se puede quitar.");
    await tx.courseInstructor.delete({ where: { courseId_userId: { courseId: id, userId } } });
    await tx.courseInstructor.updateMany({ where: { courseId: id, isOwner: true }, data: { sharePct: { increment: member.sharePct } } });
    await tx.courseInvitation.updateMany({ where: { courseId: id, userId, status: "PENDING" }, data: { status: "CANCELLED" } });
    await audit(tx, { actorId: actor.id, action: "course.leave", targetType: "Course", targetId: id, detail: { user: userId } });
  });
