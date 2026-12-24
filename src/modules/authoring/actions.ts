"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { env } from "@/env";
import { currentUser, type CurrentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { sendMail, type Mail } from "@/modules/mail";
import { remove } from "@/modules/storage/files";
import * as S from "./schemas";
import * as service from "./service";

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; message: string; field?: string };

/** Valida, ejecuta y traduce errores. No redirige: perder la sesión no debe borrar lo escrito. */
async function run<I extends z.ZodType, T>(schema: I, input: unknown, work: (user: CurrentUser, data: z.output<I>) => Promise<T>): Promise<Result<T>> {
  const user = await currentUser();
  if (!user) return { ok: false, message: "Tu sesión terminó. Ingresa en otra pestaña y vuelve a guardar." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    return { ok: false, message: issue.message, field: issue.path.join(".") || undefined };
  }
  try {
    const data = await work(user, parsed.data);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof service.RuleError) return { ok: false, message: e.message, field: e.field };
    console.error("Falló una acción del editor", e);
    return { ok: false, message: "No pudimos guardar el cambio. Vuelve a intentarlo." };
  }
}

/** El cambio ya está guardado: un fallo del correo se registra, pero no lo deshace. */
async function notify(mails: Mail[]) {
  const results = await Promise.allSettled(mails.map(sendMail));
  for (const r of results) if (r.status === "rejected") console.error("No se pudo enviar un aviso", r.reason);
}

const { id } = S;
export const createCourse = async (input: unknown) => run(S.newCourse, input, (u, d) => service.createCourse(db, u, d));
export const saveDetails = async (course: string, input: unknown) => run(z.object({ course: id, d: S.details }), { course, d: input }, (u, x) => service.updateDetails(db, u, x.course, x.d)).then(strip);
export const savePrice = async (course: string, input: unknown) => run(z.object({ course: id, d: S.price }), { course, d: input }, (u, x) => service.updatePrice(db, u, x.course, x.d)).then(strip);
export const addModule = async (course: string, title: string) => run(z.object({ course: id, title: S.moduleTitle }), { course, title }, (u, x) => service.addModule(db, u, x.course, x.title));
export const renameModule = async (course: string, module: string, title: string) => run(z.object({ course: id, module: id, title: S.moduleTitle }), { course, module, title }, (u, x) => service.renameModule(db, u, x.course, x.module, x.title));
export const deleteModule = async (course: string, module: string) => run(z.object({ course: id, module: id }), { course, module }, (u, x) => service.deleteModule(db, u, x.course, x.module));
export const addLesson = async (course: string, module: string, input: unknown) => run(z.object({ course: id, module: id, d: S.newLesson }), { course, module, d: input }, (u, x) => service.addLesson(db, u, x.course, x.module, x.d)).then(strip);
export const saveLesson = async (course: string, lesson: string, input: unknown) => run(z.object({ course: id, lesson: id, d: S.lesson }), { course, lesson, d: input }, (u, x) => service.updateLesson(db, u, x.course, x.lesson, x.d)).then(strip);
export const deleteLesson = async (course: string, lesson: string) => run(z.object({ course: id, lesson: id }), { course, lesson }, async (u, x) => remove(await service.deleteLesson(db, u, x.course, x.lesson)));
export const saveOrder = async (course: string, order: unknown) => run(z.object({ course: id, order: S.order }), { course, order }, (u, x) => service.saveOrder(db, u, x.course, x.order));
export const saveQuiz = async (course: string, lesson: string, input: unknown) => run(z.object({ course: id, lesson: id, d: S.quiz }), { course, lesson, d: input }, (u, x) => service.saveQuiz(db, u, x.course, x.lesson, x.d)).then(strip);
export const removeAsset = async (course: string, asset: string) => run(z.object({ course: id, asset: id }), { course, asset }, async (u, x) => remove(await service.removeAsset(db, u, x.course, x.asset)));

export const submitCourse = async (course: string, note: string) => run(z.object({ course: id, note: z.string().trim().max(2000, "Usa como máximo 2000 caracteres.") }), { course, note }, (u, x) => service.submit(db, u, x.course, x.note));
export const withdrawCourse = async (course: string) => run(id, course, (u, x) => service.withdraw(db, u, x));
export const archiveCourse = async (course: string, archived: boolean) => run(z.object({ course: id, archived: z.boolean() }), { course, archived }, (u, x) => service.setArchived(db, u, x.course, x.archived));
export const deleteCourse = async (course: string) => run(id, course, async (u, x) => remove(await service.deleteDraft(db, u, x)));
export const duplicateCourse = async (course: string) => run(id, course, (u, x) => service.duplicate(db, u, x));

export const inviteInstructor = async (course: string, input: unknown) =>
  run(z.object({ course: id, d: S.invitation }), { course, d: input }, async (u, x) => {
    const r = await service.invite(db, u, x.course, x.d);
    await notify([{ to: r.email, subject: "Te invitaron a un curso", text: `${u.name} te invitó a enseñar en “${r.title}” con ${x.d.sharePct} % del reparto. Acepta o rechaza desde tu panel.`, url: `${env().APP_URL}/instructor`, action: "Ver invitación" }]);
  }).then(strip);
export const respondInvitation = async (invitation: string, accept: boolean) => run(z.object({ invitation: id, accept: z.boolean() }), { invitation, accept }, (u, x) => service.respond(db, u, x.invitation, x.accept));
export const cancelInvitation = async (course: string, invitation: string) => run(z.object({ course: id, invitation: id }), { course, invitation }, (u, x) => service.cancelInvitation(db, u, x.course, x.invitation));
export const removeInstructor = async (course: string, user: string) => run(z.object({ course: id, user: id }), { course, user }, (u, x) => service.removeInstructor(db, u, x.course, x.user));

export const decideReview = async (input: unknown) =>
  run(S.decision, input, async (u, d) => {
    const r = await service.decide(db, u, d);
    const what = r.isChange ? "los cambios de" : "el curso";
    await notify(r.emails.map((to) => ({
      to,
      subject: d.approve ? `Aprobamos ${what} “${r.title}”` : `Hay correcciones para “${r.title}”`,
      text: `${d.approve ? (r.isChange ? "Los cambios ya se ven en el sitio." : "Tu curso ya está publicado.") : "Revisa los comentarios y vuelve a enviarlo cuando esté listo."}${d.comments ? ` Comentarios: ${d.comments}` : ""}`,
      url: `${env().APP_URL}/instructor/cursos/${r.courseId}/revision`,
      action: "Abrir el curso",
    })));
  });

export const saveProfile = async (input: unknown) =>
  run(S.profile, input, async (u, d) => {
    if (!u.isInstructor) throw new service.RuleError("Necesitas ser instructor para editar este perfil.");
    await db.instructorProfile.update({ where: { userId: u.id }, data: d });
  });

/** Los esquemas anidados anteponen "d." al nombre del campo. */
function strip<T>(r: Result<T>): Result<T> {
  return r.ok || !r.field?.startsWith("d.") ? r : { ...r, field: r.field.slice(2) };
}
