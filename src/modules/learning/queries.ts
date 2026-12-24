import "server-only";
import { cache } from "react";
import { db } from "@/modules/db";
import { learnerAccess, type Actor } from "@/modules/auth/policy";
import { canEdit } from "@/modules/authoring/service";
import { enrollmentOf, hasSubscription, standingOf } from "./access";
import { attemptsLeft, counted, progressOf, resumeLesson, type GradedQuestion } from "./rules";

const doneSet = (rows: { lessonId: string; completedAt: Date | null }[]) => new Set(rows.filter((r) => r.completedAt).map((r) => r.lessonId));

/** Curso, temario visible y avance propio. null si la persona no puede estudiarlo ni editarlo. */
export const studyCourse = cache(async (slug: string, actor: Actor) => {
  const course = await db.course.findUnique({
    where: { slug },
    include: {
      category: { include: { parent: true } },
      instructors: { orderBy: { isOwner: "desc" }, select: { userId: true, isOwner: true, user: { select: { name: true } } } },
      modules: { where: { lessons: { some: { isVisible: true } } }, orderBy: { position: "asc" }, include: { lessons: { where: { isVisible: true }, orderBy: { position: "asc" }, select: { id: true, title: true, type: true, durationSec: true, isRequired: true } } } },
    },
  });
  if (!course) return null;
  const { enrollment, standing } = await enrollmentOf(db, actor.id, course);
  const access = learnerAccess(actor, { status: course.status, instructorIds: course.instructors.map((i) => i.userId) }, standing);
  if (!access) return null;
  const lessons = course.modules.flatMap((m) => m.lessons);
  const done = access === "student" ? doneSet(await db.lessonProgress.findMany({ where: { userId: actor.id, lessonId: { in: lessons.map((l) => l.id) } } })) : new Set<string>();
  const certificate = access === "student" ? await db.certificate.findUnique({ where: { userId_courseId: { userId: actor.id, courseId: course.id } } }) : null;
  return { course, lessons, access, enrollment, done, certificate, teaches: canEdit(actor, course), progress: progressOf(lessons, done), resume: resumeLesson(lessons, done, enrollment?.lastLessonId ?? null) };
});

export async function studyLesson(lessonId: string, actor: Actor, teaches: boolean) {
  const [lesson, progress, notes, threads] = await Promise.all([
    db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { resources: { orderBy: { createdAt: "asc" }, include: { asset: { select: { id: true, name: true, size: true } } } } } }),
    db.lessonProgress.findUnique({ where: { userId_lessonId: { userId: actor.id, lessonId } } }),
    db.note.findMany({ where: { userId: actor.id, lessonId }, orderBy: [{ atSec: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] }),
    db.thread.findMany({
      where: { lessonId, ...(!teaches && { status: "VISIBLE" }) }, orderBy: { createdAt: "desc" }, take: 100,
      include: { user: { select: { name: true } }, replies: { where: teaches ? {} : { status: "VISIBLE" }, orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } } },
    }),
  ]);
  return { lesson, progress, notes, threads };
}

/** Nunca envía al navegador qué respuestas son correctas antes de tiempo. */
export async function studyQuiz(lessonId: string, userId: string) {
  const quiz = await db.quiz.findUnique({ where: { lessonId }, include: { questions: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } }, attempts: { where: { userId }, orderBy: { createdAt: "desc" } }, grants: { where: { userId } } } });
  if (!quiz) return null;
  const left = attemptsLeft(quiz.maxAttempts, quiz.grants[0]?.extra ?? 0, quiz.attempts.length);
  const passed = quiz.attempts.some((a) => a.passed);
  const last = quiz.attempts.find((a) => a.passed) ?? quiz.attempts[0];
  const reveal = passed || left === 0;
  const questions = quiz.questions.map((q) => ({ id: q.id, text: q.text, multiple: q.options.filter((o) => o.isCorrect).length > 1, options: q.options.map((o) => ({ id: o.id, text: o.text })) }));
  if (quiz.shuffle) for (let i = questions.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [questions[i], questions[j]] = [questions[j]!, questions[i]!]; }
  return {
    passPct: quiz.passPct, left, passed, questions,
    last: last && {
      id: last.id, scorePct: last.scorePct, passed: last.passed, createdAt: last.createdAt, reveal,
      // Con intentos disponibles se dice qué preguntas fallaron, no cuál era la respuesta.
      questions: (last.answers as unknown as GradedQuestion[]).map((q) => ({ text: q.text, correct: q.correct, explanation: reveal || q.correct ? q.explanation : "", options: q.options.map((o) => ({ text: o.text, chosen: o.chosen, isCorrect: reveal || (q.correct && o.chosen) ? o.isCorrect : null })) })),
    },
  };
}

export async function myCourses(userId: string) {
  const rows = await db.enrollment.findMany({
    where: { userId, status: "ACTIVE", course: { status: { in: ["PUBLISHED", "ARCHIVED"] } } },
    orderBy: { lastActivityAt: "desc" },
    include: { course: { include: { category: { include: { parent: true } }, instructors: { orderBy: { isOwner: "desc" }, include: { user: { select: { name: true } } } }, modules: { orderBy: { position: "asc" }, include: { lessons: { where: { isVisible: true }, orderBy: { position: "asc" }, select: { id: true, title: true, isRequired: true } } } } } } },
  });
  const [subscribed, progress, certificates] = await Promise.all([
    hasSubscription(db, userId),
    db.lessonProgress.findMany({ where: { userId, completedAt: { not: null } }, select: { lessonId: true, completedAt: true } }),
    db.certificate.findMany({ where: { userId }, orderBy: { issuedAt: "desc" } }),
  ]);
  const done = doneSet(progress);
  return {
    certificates,
    courses: rows.map((r) => {
      const lessons = r.course.modules.flatMap((m) => m.lessons);
      return { ...r, lapsed: standingOf(r, subscribed, r.course.inSubscription) === "LAPSED", progress: progressOf(lessons, done), next: resumeLesson(lessons, done, r.lastLessonId) };
    }),
  };
}

export const myEnrollment = async (userId: string, course: { id: string; inSubscription: boolean }) => (await enrollmentOf(db, userId, course)).standing;

/* Instructor */
const teaching = (userId: string) => ({ instructors: { some: { userId } } });

export const teachingCourses = (userId: string) =>
  db.course.findMany({ where: { ...teaching(userId), status: { in: ["PUBLISHED", "ARCHIVED"] } }, orderBy: { title: "asc" }, select: { id: true, title: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } } });

export const STUDENTS_PAGE = 20;
/** Alumnos de un curso que enseña la persona, sin correos. */
export async function courseStudents(userId: string, courseId: string, wanted: number) {
  const course = await db.course.findFirst({ where: { id: courseId, ...teaching(userId) }, select: { modules: { orderBy: { position: "asc" }, select: { lessons: { where: { isVisible: true }, orderBy: { position: "asc" }, select: { id: true, title: true, isRequired: true, quiz: { select: { id: true, maxAttempts: true } } } } } } } });
  if (!course) return null;
  const lessons = course.modules.flatMap((m) => m.lessons);
  const goal = counted(lessons).map((l) => l.id);
  const where = { courseId, status: "ACTIVE" as const };
  const total = await db.enrollment.count({ where });
  const pages = Math.max(1, Math.ceil(total / STUDENTS_PAGE)), page = Math.min(pages, wanted);
  const rows = await db.enrollment.findMany({ where, orderBy: [{ lastActivityAt: "desc" }, { id: "asc" }], skip: (page - 1) * STUDENTS_PAGE, take: STUDENTS_PAGE, include: { user: { select: { name: true } } } });
  const ids = rows.map((r) => r.userId);
  const limited = lessons.filter((l) => l.quiz?.maxAttempts);
  const [done, attempts, grants] = await Promise.all([
    db.lessonProgress.groupBy({ by: ["userId"], where: { userId: { in: ids }, lessonId: { in: goal }, completedAt: { not: null } }, _count: true }),
    db.quizAttempt.findMany({ where: { userId: { in: ids }, quizId: { in: limited.map((l) => l.quiz!.id) } }, select: { userId: true, quizId: true, passed: true } }),
    db.quizGrant.findMany({ where: { userId: { in: ids }, quizId: { in: limited.map((l) => l.quiz!.id) } } }),
  ]);
  return {
    total, pages, page, lessons: goal.length,
    students: rows.map((r) => ({
      id: r.userId, name: r.user.name, since: r.createdAt, last: r.lastActivityAt, completedAt: r.completedAt,
      done: done.find((d) => d.userId === r.userId)?._count ?? 0,
      blocked: limited.filter((l) => {
        const own = attempts.filter((a) => a.userId === r.userId && a.quizId === l.quiz!.id);
        return !own.some((a) => a.passed) && attemptsLeft(l.quiz!.maxAttempts, grants.find((g) => g.userId === r.userId && g.quizId === l.quiz!.id)?.extra ?? 0, own.length) === 0;
      }).map((l) => ({ id: l.id, title: l.title })),
    })),
  };
}

const waiting = { answered: false, resolved: false, status: "VISIBLE" as const };
export const waitingQuestions = (userId: string) => db.thread.count({ where: { ...waiting, lesson: { module: { course: teaching(userId) } } } });
export const newStudents = (userId: string) => db.enrollment.count({ where: { status: "ACTIVE", createdAt: { gte: new Date(Date.now() - 30 * 86400_000) }, course: teaching(userId) } });

export async function questionInbox(userId: string, filter: { all: boolean; courseId?: string; page: number }) {
  const where = { ...(filter.all ? {} : waiting), lesson: { module: { course: { ...teaching(userId), ...(filter.courseId && { id: filter.courseId }) } } } };
  const total = await db.thread.count({ where });
  const pages = Math.max(1, Math.ceil(total / 20)), page = Math.min(pages, filter.page);
  const threads = await db.thread.findMany({
    where, orderBy: { createdAt: filter.all ? "desc" : "asc" }, skip: (page - 1) * 20, take: 20,
    include: { user: { select: { name: true } }, lesson: { select: { id: true, title: true, module: { select: { course: { select: { slug: true, title: true } } } } } }, replies: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } } },
  });
  return { total, pages, page, threads };
}

export const unreadNotices = cache((userId: string) => db.notification.count({ where: { userId, readAt: null } }));
