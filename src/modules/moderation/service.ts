import type { Prisma, PrismaClient, ReportTarget } from "@/generated/prisma/client";
import { audit } from "@/modules/audit";
import { canUseAdmin, isActive, type Actor } from "@/modules/auth/policy";
import { RuleError } from "@/modules/authoring/service";
import { forumAccess, refreshRating } from "@/modules/learning/service";
import { tellAdmins } from "@/modules/notices";

type Tx = Prisma.TransactionClient;
const gone = () => new RuleError("Ese contenido ya no existe.");

/** Autor, título y ubicación del contenido, o null si se eliminó. */
export async function findTarget(db: Tx | PrismaClient, type: ReportTarget, id: string) {
  if (type === "RATING") {
    const r = await db.rating.findUnique({ where: { id }, include: { course: { select: { title: true, slug: true } } } });
    return r && { userId: r.userId, body: r.comment, status: r.status, name: r.course.title, courseId: r.courseId, lessonId: null, href: `/cursos/${r.course.slug}` };
  }
  const lesson = { select: { id: true, module: { select: { course: { select: { id: true, slug: true } } } } } } as const;
  const reply = type === "REPLY" ? await db.reply.findUnique({ where: { id }, include: { thread: { include: { lesson } } } }) : null;
  const thread = type === "THREAD" ? await db.thread.findUnique({ where: { id }, include: { lesson } }) : reply?.thread;
  if (!thread) return null;
  const course = thread.lesson.module.course;
  return { userId: (reply ?? thread).userId, body: reply ? reply.body : `${thread.title}\n${thread.body}`, status: (reply ?? thread).status, name: thread.title, courseId: course.id, lessonId: thread.lesson.id, href: `/aprender/${course.slug}/${thread.lesson.id}#pregunta-${thread.id}` };
}

export async function report(db: PrismaClient, actor: Actor, type: ReportTarget, targetId: string, reason: string, now = new Date()) {
  if (!isActive(actor)) throw new RuleError("Tu cuenta no está activa.");
  await db.$transaction(async (tx) => {
    const target = await findTarget(tx, type, targetId);
    if (!target || target.status === "HIDDEN") throw gone();
    // Solo se reporta lo que se puede ver.
    if (target.lessonId) await forumAccess(tx, actor, target.lessonId);
    if (target.userId === actor.id) throw new RuleError("Es tu propio contenido: puedes editarlo o eliminarlo.");
    if ((await tx.report.count({ where: { reporterId: actor.id, createdAt: { gt: new Date(now.getTime() - 86_400_000) } } })) >= 20) throw new RuleError("Enviaste muchos reportes hoy. Inténtalo mañana.");
    const key = { targetType: type, targetId };
    const first = !(await tx.report.count({ where: { ...key, status: "OPEN" } }));
    const { count } = await tx.report.createMany({ data: { ...key, reporterId: actor.id, reason }, skipDuplicates: true });
    if (!count) throw new RuleError("Ya reportaste este contenido. Lo estamos revisando.");
    if (first) await tellAdmins(tx, { title: "Contenido reportado", body: reason, href: "/admin/moderacion" });
  });
}

/** Oculta o muestra un contenido y cierra los reportes que tenga abiertos. */
export async function moderate(db: PrismaClient, admin: Actor, type: ReportTarget, targetId: string, hide: boolean) {
  if (!canUseAdmin(admin)) throw new RuleError("No tienes permiso para esto.");
  await db.$transaction(async (tx) => {
    const target = await findTarget(tx, type, targetId);
    const status = hide ? ("HIDDEN" as const) : ("VISIBLE" as const);
    if (target && target.status !== status) {
      if (type === "RATING") { await tx.rating.update({ where: { id: targetId }, data: { status } }); await refreshRating(tx, target.courseId); }
      else if (type === "THREAD") await tx.thread.update({ where: { id: targetId }, data: { status, hiddenByAdmin: hide } });
      else await tx.reply.update({ where: { id: targetId }, data: { status, hiddenByAdmin: hide } });
      await audit(tx, { actorId: admin.id, action: `${type.toLowerCase()}.${hide ? "hide" : "show"}`, targetType: type, targetId, detail: { name: target.name } });
    }
    const { count } = await tx.report.updateMany({ where: { targetType: type, targetId, status: "OPEN" }, data: { status: hide ? "HIDDEN" : "KEPT", resolvedAt: new Date() } });
    if (count && target && !hide) await audit(tx, { actorId: admin.id, action: "report.dismiss", targetType: type, targetId, detail: { name: target.name } });
  });
}
